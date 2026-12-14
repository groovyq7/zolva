import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { isHouseOwner } from "@/lib/agents/house";
import { isTested } from "@/lib/agents/tested";
import { cachedBody, peekCachedBody } from "@/lib/public-api/http";
import { volTrendDetailBody } from "@/lib/public-api/signals-data";
import { db } from "@/lib/supabase";

import { TERMINAL_MARKETS } from "./markets";
import { canCopyToStudio } from "./studio-preset";
import { buildSnapshot, panelHourKey, panelOf, tradesOnTerminalMarkets, type AgentInput, type DecisionInput, type PositionInput, type TerminalPanel, type TerminalSnapshot } from "./panel";

/**
 * The "Zolva says" data of every terminal market, built once per hour (docs/trading-terminal-plan.md, section 5).
 *
 * Egress: the database is read only when the edge cache misses, which is once per hour bucket per Cloudflare data
 * center. One build reads, for all 6 markets together:
 * - the Vol Trend signal (volTrendDetailBody: its own 5 minute edge cache, one agent row and its positions; prices
 *   from getMarket's caches);
 * - the published agents on these perps (agent_stats and their params), their positions on these perps;
 * - the last TRADE_HOURS of paper trades with their reasons (agent_activity, the same function as /activity);
 * - each agent's decisions in the newest hour it ran (one agent_runs row per agent).
 * Prices and candles never come from here: the browser reads them from Lighter.
 */

/** Hours of trades kept for chart markers and "Recent trades". */
// 48 hours, not 7 days: the 7 day read was 142 KB of the 202 KB a build cost (plan section 5).
export const TRADE_HOURS = 48;

const ADDRESSES = TERMINAL_MARKETS.map((market) => market.tokenAddress);

type StatsRow = {
  id: string;
  owner: string;
  name: string;
  status: "active" | "paused";
  token_addresses: string[];
  start_capital: number | string;
  equity: number | string;
  hold_equity: number | string;
  max_drawdown: number | string;
  mode: "paper" | "live";
  last_ts: string | null;
};

type ActivityTrade = { ts: string; agent_id: string; agent_name: string; symbol: string; side: string; price: number | string; reasoning: string | null };

async function loadAgents(client: SupabaseClient, symbols: Map<string, string>): Promise<{ agents: AgentInput[]; lastTs: Map<string, string> }> {
  const stats = await client
    .from("agent_stats")
    .select("id, owner, name, status, token_addresses, start_capital, equity, hold_equity, max_drawdown, mode, last_ts")
    .overlaps("token_addresses", ADDRESSES)
    .eq("status", "active")
    .not("published_at", "is", null);
  if (stats.error) throw new Error(`Loading terminal agents failed: ${stats.error.message}`);
  const rows = stats.data as StatsRow[];
  if (!rows.length) return { agents: [], lastTs: new Map() };

  // Only the parts isTested reads, not the whole params (structure agents carry large setups).
  const params = await client
    .from("agents")
    .select("id, rules:params->rules, sizing:params->sizing, leverage:params->leverage, stop_loss_pct:params->stop_loss_pct, max_position_pct:params->max_position_pct, portfolio:params->portfolio, venue:params->>venue, strategy")
    .in("id", rows.map((row) => row.id));
  if (params.error) throw new Error(`Loading terminal agent settings failed: ${params.error.message}`);
  type ParamsRow = { id: string; strategy: string; venue: string | null; rules: unknown; sizing: unknown; leverage: unknown; stop_loss_pct: unknown; max_position_pct: unknown; portfolio: { leverage?: unknown } | null };
  const paramsOf = new Map((params.data as ParamsRow[]).map((row) => [row.id, row]));

  const agents = rows.map((row): AgentInput => {
    const start = Number(row.start_capital);
    const returnPct = (Number(row.equity) / start - 1) * 100;
    const holdPct = (Number(row.hold_equity) / start - 1) * 100;
    const settings = paramsOf.get(row.id);
    const tested =
      row.mode === "paper" &&
      settings !== undefined &&
      isTested({
        strategy: settings.strategy,
        venue: settings.venue === "perps" ? "perps" : "spot",
        symbols: row.token_addresses.map((address) => symbols.get(address) ?? "?"),
        params: { rules: settings.rules, sizing: settings.sizing, stop_loss_pct: settings.stop_loss_pct, max_position_pct: settings.max_position_pct, portfolio: settings.portfolio },
      });
    return {
      id: row.id,
      name: row.name,
      isHouse: isHouseOwner(row.owner),
      live: row.mode === "live",
      tested,
      tokenAddresses: row.token_addresses,
      returnPct,
      edge: returnPct - holdPct,
      maxDrawdownPct: Number(row.max_drawdown) * 100,
      copyable:
        settings !== undefined &&
        canCopyToStudio({
          live: row.mode === "live",
          strategy: settings.strategy,
          venue: settings.venue === "perps" ? "perps" : "spot",
          tokenAddresses: row.token_addresses,
          params: { rules: settings.rules, sizing: settings.sizing, leverage: settings.leverage },
        }),
    };
  });
  return { agents, lastTs: new Map(rows.filter((row) => row.last_ts).map((row) => [row.id, row.last_ts!])) };
}

async function loadPositions(client: SupabaseClient, agentIds: string[]): Promise<PositionInput[]> {
  if (!agentIds.length) return [];
  const { data, error } = await client.from("positions").select("agent_id, token_address, side").in("agent_id", agentIds).in("token_address", ADDRESSES);
  if (error) throw new Error(`Loading terminal positions failed: ${error.message}`);
  return (data as { agent_id: string; token_address: string; side: string | null }[]).map((row) => ({
    agentId: row.agent_id,
    tokenAddress: row.token_address,
    side: row.side === "short" ? "short" : "long",
  }));
}

/** Each agent's decisions on the terminal markets in the newest hour it ran: one agent_runs row per agent. */
async function loadDecisions(client: SupabaseClient, lastTs: Map<string, string>): Promise<DecisionInput[]> {
  // Agents run together, so a handful of distinct hours: one query per hour.
  const byHour = new Map<string, string[]>();
  for (const [agentId, ts] of lastTs) byHour.set(ts, [...(byHour.get(ts) ?? []), agentId]);
  const results = await Promise.all(
    [...byHour].map(([ts, ids]) => client.from("agent_runs").select("agent_id, ts, decisions").eq("ts", ts).in("agent_id", ids)),
  );
  const out: DecisionInput[] = [];
  for (const result of results) {
    if (result.error) throw new Error(`Loading terminal decisions failed: ${result.error.message}`);
    for (const row of result.data as { agent_id: string; ts: string; decisions: unknown }[]) {
      if (!Array.isArray(row.decisions)) continue;
      for (const decision of row.decisions as { token?: string; action?: string; reasoning?: string }[]) {
        if (!decision.token || !ADDRESSES.includes(decision.token) || !decision.action) continue;
        out.push({ ts: Date.parse(row.ts) / 1000, agentId: row.agent_id, tokenAddress: decision.token, action: decision.action, reasoning: decision.reasoning ?? null });
      }
    }
  }
  return out;
}

async function loadTrades(client: SupabaseClient, nowSeconds: number, addressOfSymbol: Map<string, string>) {
  const { data, error } = await client.rpc("agent_activity", { p_from: new Date((nowSeconds - TRADE_HOURS * 3600) * 1000).toISOString(), p_trade_limit: 2000 });
  if (error) throw new Error(`Loading terminal trades failed: ${error.message}`);
  const trades = ((data as { trades?: ActivityTrade[] } | null)?.trades ?? []).map((row) => ({
    ts: Date.parse(row.ts) / 1000,
    agentId: row.agent_id,
    agentName: row.agent_name,
    symbol: row.symbol,
    side: row.side,
    price: Number(row.price),
    reasoning: row.reasoning,
  }));
  return tradesOnTerminalMarkets(trades, addressOfSymbol);
}

/** Builds the snapshot from the database. Exported for the egress measurement script; pages use getTerminalSnapshot. */
export async function buildTerminalSnapshot(client: SupabaseClient = db()): Promise<TerminalSnapshot> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  // The perps' symbols from the tokens table: agent_activity names markets by symbol, so they are mapped back to the
  // token address here, and terminal markets are then matched by address (lib/terminal/markets.ts).
  const tokens = await client.from("tokens").select("address, symbol").eq("venue", "lighter");
  if (tokens.error) throw new Error(`Loading perps failed: ${tokens.error.message}`);
  const tokenRows = tokens.data as { address: string; symbol: string }[];
  const symbolOf = new Map(tokenRows.map((row) => [row.address, row.symbol]));
  const addressOfSymbol = new Map(tokenRows.map((row) => [row.symbol, row.address]));

  const [detail, { agents, lastTs }, trades] = await Promise.all([volTrendDetailBody(), loadAgents(client, symbolOf), loadTrades(client, nowSeconds, addressOfSymbol)]);
  const [positions, decisions] = await Promise.all([loadPositions(client, agents.map((agent) => agent.id)), loadDecisions(client, lastTs)]);
  return buildSnapshot({ detail, agents, positions, trades, decisions, builtAt: nowSeconds, tradeHours: TRADE_HOURS });
}

/** The snapshot for this hour bucket, from the edge cache when another visitor already built it. */
const snapshotKey = () => `terminal/v2/${panelHourKey(Math.floor(Date.now() / 1000))}`;

export async function getTerminalSnapshot(): Promise<TerminalSnapshot> {
  const snapshot = await cachedBody(snapshotKey(), 3600, () => buildTerminalSnapshot());
  if (!snapshot) throw new Error("Building the terminal snapshot failed");
  return snapshot;
}

/** One market's panel, or null for a market the terminal does not list. */
export async function getTerminalPanel(symbol: string): Promise<TerminalPanel | null> {
  return panelOf(await getTerminalSnapshot(), symbol);
}

/**
 * The page's first render: this hour's panel if the data center already built the snapshot, or "pending" when it
 * has not (the page then renders at once and the browser loads /api/terminal/<market>, which builds it once). The
 * page never builds the snapshot itself on a cold hour: a 7 second wait before any pixel is worse than a skeleton.
 * Outside the Workers runtime (no edge cache) it builds, as before.
 */
export async function peekTerminalPanel(symbol: string): Promise<TerminalPanel | null | "pending"> {
  const peeked = await peekCachedBody<TerminalSnapshot>(snapshotKey());
  if (peeked === "miss") return "pending";
  return panelOf(peeked ? peeked.body : await getTerminalSnapshot(), symbol);
}
