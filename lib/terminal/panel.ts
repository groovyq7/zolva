/**
 * The "Zolva says" panel of Zolva Terminal (docs/trading-terminal-plan.md, section 3): data shaping only. The server
 * loads the rows once an hour (lib/terminal/panel-data.ts) and this file turns them into one small snapshot per
 * market: the Vol Trend signal, the published agents trading that market, their decisions this hour and their
 * trades (chart markers). Pure, so it is unit tested.
 *
 * Wording rule (plan section 7): returns are always shown next to holding the same markets; nothing here says an
 * agent makes money.
 */
import type { MarketDetail, VolTrendDetail } from "../public-api/signals.ts";

import { TERMINAL_MARKETS, terminalMarketByAddress } from "./markets.ts";

export type Side = "long" | "short" | "flat";
export type TradeSide = "buy" | "sell" | "short" | "cover";
export type DecisionAction = TradeSide | "hold";

/** One published agent trading a terminal market, as loaded from agent_stats (paper and live). */
export type AgentInput = {
  id: string;
  name: string;
  isHouse: boolean;
  live: boolean;
  tested: boolean;
  tokenAddresses: string[];
  returnPct: number;
  /** Return minus holding the same markets, percentage points. */
  edge: number;
  maxDrawdownPct: number;
  /** The Studio can rebuild this agent exactly ("Copy to Studio"): see canCopyToStudio. */
  copyable: boolean;
};

export type PositionInput = { agentId: string; tokenAddress: string; side: "long" | "short" };

/** A paper trade with the agent's own reason (agent_activity), its market already resolved to a token address. */
export type TradeInput = { ts: number; agentId: string; agentName: string; tokenAddress: string; side: TradeSide; price: number; reasoning: string | null };

/** One agent's decision for one market in the newest hour it ran (agent_runs.decisions). */
export type DecisionInput = { ts: number; agentId: string; tokenAddress: string; action: string; reasoning: string | null };

export type Badge = "Live" | "Tested" | "Experiment" | "Community";

export type AgentView = {
  id: string;
  name: string;
  badge: Badge;
  side: Side;
  returnPct: number;
  vsHoldingPts: number;
  maxDrawdownPct: number;
  /** Path of the agent's proof page. */
  proof: string;
  /** Studio link that starts from this agent's rules, on paper; null when the Studio cannot rebuild it. */
  copy: string | null;
};

export type TradeView = { ts: number; agentId: string; agentName: string; side: TradeSide; price: number; reasoning: string };

export type DecisionView = { ts: number; agentId: string; agentName: string; action: DecisionAction; side: Side; reasoning: string };

export type SignalView = {
  /** Short headline, e.g. "Downtrend · short". */
  regime: string;
  tone: "short" | "long" | "flat";
  held: "long" | "short" | "cash";
  entry: "long" | "short" | "none";
  price: number | null;
  /** The 1,200 hour average (read from the rule's own short level), or null. */
  average: number | null;
  longAbove: number | null;
  shortBelow: number | null;
  /** 7 day funding as a yearly percent; positive when longs pay. */
  fundingAnnualPct: number | null;
  shortsAllowed: boolean | null;
  reasoning: string;
};

export type MarketPanel = {
  symbol: string;
  signal: SignalView | null;
  agents: AgentView[];
  /** Each agent's decision on this market in the newest hour it ran, trades first. */
  decisions: DecisionView[];
  /** Trades on this market over the snapshot's window, newest first: the chart markers and "Recent trades". */
  trades: TradeView[];
};

/** The overview row of the market list: what the Vol Trend rule holds there now. */
export type OverviewRow = { symbol: string; held: "long" | "short" | "cash"; entry: "long" | "short" | "none"; agents: number };

export type TerminalSnapshot = {
  /** Start of the hour the signal is for, ISO; null without a signal. */
  asOf: string | null;
  /** When the snapshot was built, unix seconds. */
  builtAt: number;
  /** Hours of trades kept for markers. */
  tradeHours: number;
  overview: OverviewRow[];
  markets: Record<string, MarketPanel>;
};

/** The slice of a snapshot one market's page and route serve. */
export type TerminalPanel = Omit<TerminalSnapshot, "markets"> & { market: MarketPanel };

const round = (value: number, digits = 2) => Number(value.toFixed(digits));

export function badgeOf(agent: Pick<AgentInput, "live" | "tested" | "isHouse">): Badge {
  if (agent.live) return "Live";
  if (agent.tested) return "Tested";
  return agent.isHouse ? "Experiment" : "Community";
}

/** The regime headline: what the rule holds first (it has hysteresis), else what it would open this hour. */
export function signalView(row: MarketDetail): SignalView {
  const held = row.held;
  const tone: SignalView["tone"] = held === "short" || (held === "cash" && row.entry === "short") ? "short" : held === "long" || (held === "cash" && row.entry === "long") ? "long" : "flat";
  const regime =
    held === "short"
      ? "Downtrend · short"
      : held === "long"
        ? "Uptrend · long"
        : row.entry === "short"
          ? "Downtrend · short signal"
          : row.entry === "long"
            ? "Uptrend · long signal"
            : "No clear trend · flat";
  const shortBelow = row.levels.shortBelow;
  return {
    regime,
    tone,
    held,
    entry: row.entry,
    price: row.price,
    // The short level is the average minus 3% (VOL_TREND_1200_LS), so the average is read back from the rule's level.
    average: shortBelow !== null ? round(shortBelow / 0.97, 6) : null,
    longAbove: row.levels.longAbove,
    shortBelow,
    fundingAnnualPct: row.funding?.annualPct ?? null,
    shortsAllowed: row.funding?.shortsAllowed ?? null,
    reasoning: row.reasoning,
  };
}

const sideOf = (positions: Map<string, "long" | "short">, agentId: string, tokenAddress: string): Side => positions.get(`${agentId}|${tokenAddress}`) ?? "flat";

const BADGE_ORDER: Record<Badge, number> = { Live: 0, Tested: 1, Experiment: 2, Community: 3 };

const ACTIONS = new Set<DecisionAction>(["buy", "sell", "short", "cover", "hold"]);

/** Builds the per-market panels from one hour's rows. `detail` is null when the signal source is missing. */
export function buildSnapshot(input: {
  detail: VolTrendDetail | null;
  agents: AgentInput[];
  positions: PositionInput[];
  trades: TradeInput[];
  decisions: DecisionInput[];
  builtAt: number;
  tradeHours: number;
}): TerminalSnapshot {
  const positions = new Map(input.positions.map((position) => [`${position.agentId}|${position.tokenAddress}`, position.side]));
  const agentById = new Map(input.agents.map((agent) => [agent.id, agent]));
  const markets: Record<string, MarketPanel> = {};

  for (const market of TERMINAL_MARKETS) {
    const detailRow = input.detail?.markets.find((row) => row.address === market.tokenAddress) ?? null;
    const onMarket = input.agents.filter((agent) => agent.tokenAddresses.includes(market.tokenAddress));
    const agents = onMarket
      .map(
        (agent): AgentView => ({
          id: agent.id,
          name: agent.name,
          badge: badgeOf(agent),
          side: sideOf(positions, agent.id, market.tokenAddress),
          returnPct: round(agent.returnPct),
          vsHoldingPts: round(agent.edge),
          maxDrawdownPct: round(agent.maxDrawdownPct),
          proof: `/agents/${agent.id}/proof`,
          copy: agent.copyable ? `/studio?from=${agent.id}` : null,
        }),
      )
      .sort((a, b) => BADGE_ORDER[a.badge] - BADGE_ORDER[b.badge] || b.vsHoldingPts - a.vsHoldingPts);

    const decisions = input.decisions
      .filter((decision) => decision.tokenAddress === market.tokenAddress && agentById.has(decision.agentId) && ACTIONS.has(decision.action as DecisionAction))
      .map(
        (decision): DecisionView => ({
          ts: decision.ts,
          agentId: decision.agentId,
          agentName: agentById.get(decision.agentId)!.name,
          action: decision.action as DecisionAction,
          side: sideOf(positions, decision.agentId, market.tokenAddress),
          reasoning: decision.reasoning ?? "",
        }),
      )
      // Trades first, then holds; newest first inside each.
      .sort((a, b) => Number(a.action === "hold") - Number(b.action === "hold") || b.ts - a.ts || a.agentName.localeCompare(b.agentName));

    const trades = input.trades
      .filter((trade) => trade.tokenAddress === market.tokenAddress)
      .map((trade): TradeView => ({ ts: trade.ts, agentId: trade.agentId, agentName: trade.agentName, side: trade.side, price: trade.price, reasoning: trade.reasoning ?? "" }))
      .sort((a, b) => b.ts - a.ts || a.agentName.localeCompare(b.agentName));

    markets[market.symbol] = { symbol: market.symbol, signal: detailRow ? signalView(detailRow) : null, agents, decisions, trades };
  }

  return {
    asOf: input.detail?.asOf ?? null,
    builtAt: input.builtAt,
    tradeHours: input.tradeHours,
    overview: TERMINAL_MARKETS.map((market) => {
      const panel = markets[market.symbol];
      return { symbol: market.symbol, held: panel.signal?.held ?? "cash", entry: panel.signal?.entry ?? "none", agents: panel.agents.length };
    }),
    markets,
  };
}

/** One market's slice of the snapshot, or null for a market the terminal does not list. */
export function panelOf(snapshot: TerminalSnapshot, symbol: string): TerminalPanel | null {
  const market = snapshot.markets[symbol];
  if (!market) return null;
  const { markets: _all, ...rest } = snapshot;
  void _all;
  return { ...rest, market };
}

/** Resolves agent_activity's trade rows (named by the tokens table symbol) to terminal markets by token address. */
export function tradesOnTerminalMarkets(
  rows: { ts: number; agentId: string; agentName: string; symbol: string; side: string; price: number; reasoning: string | null }[],
  addressOfSymbol: Map<string, string>,
): TradeInput[] {
  const out: TradeInput[] = [];
  for (const row of rows) {
    const address = addressOfSymbol.get(row.symbol);
    if (!address || !terminalMarketByAddress(address)) continue;
    if (row.side !== "buy" && row.side !== "sell" && row.side !== "short" && row.side !== "cover") continue;
    out.push({ ts: row.ts, agentId: row.agentId, agentName: row.agentName, tokenAddress: address, side: row.side, price: row.price, reasoning: row.reasoning });
  }
  return out;
}

/** Seconds until the panel can change: agents decide once an hour, a few minutes past the hour (see PANEL_ROLL_SECONDS). */
export const PANEL_ROLL_SECONDS = 12 * 60;

/** The hour bucket a snapshot belongs to: rolls PANEL_ROLL_SECONDS after each full hour, once the hourly tick wrote. */
export function panelHourKey(nowSeconds: number): number {
  return Math.floor((nowSeconds - PANEL_ROLL_SECONDS) / 3600);
}

/** Seconds until the next hour bucket starts (at least 60). */
export function secondsToNextPanel(nowSeconds: number): number {
  const next = (panelHourKey(nowSeconds) + 1) * 3600 + PANEL_ROLL_SECONDS;
  return Math.max(60, next - nowSeconds);
}
