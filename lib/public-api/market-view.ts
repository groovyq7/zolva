/**
 * get_market_view (MCP) and GET /api/public/v1/markets/{symbol}/view: what Zolva's published paper agents
 * do on one market and why, in one answer. Per agent: its position and the newest decision with the
 * engine's own reason; plus counts. Statistics about paper agents, never a recommendation, and never fed
 * back into runHour. Pure, so it is unit tested; the loader is marketViewBody in data.ts.
 */
import type { Decision } from "../engine/engine.ts";

/** Below this many agents the answer says the view rests on too few agents (same bar as get_consensus). */
export const MIN_VIEW_AGENTS = 3;

/** Longest reason returned per decision; the agent page has the full one. */
export const VIEW_REASON_LIMIT = 400;

/** One active published paper agent as the cached source holds it: positions and newest decisions by token address. */
export type ViewSourceAgent = {
  id: string;
  name: string;
  strategy: string;
  strategyName: string;
  byZolva: boolean;
  tested: boolean;
  venue: "spot" | "perps";
  /** Market symbols the agent watches (from the token allowlist). */
  markets: string[];
  /** The agent's newest hourly run, ISO, or null when it has not run yet. */
  lastRunAt: string | null;
  url: string;
  /** Open positions by token address (lowercase). */
  positions: Record<string, "long" | "short">;
  /** The newest run's decision by token address (lowercase). */
  latest: Record<string, { action: Decision["action"]; reasoning: string }>;
};

export type ViewSource = { agents: ViewSourceAgent[]; asOf: string | null };

export type ViewMarket = {
  symbol: string;
  name: string;
  address: string | null;
  venue: "spot" | "perps";
  assetClass: string;
  priceUsd: number;
  url: string;
};

const ADDRESS = /^0x[0-9a-f]{40}$/i;

/**
 * The market a caller asked for. An address must match the token address exactly (same-name clones exist,
 * so an address is the safe way to ask); a symbol matches Zolva's own symbol, not case sensitive. When both
 * are given they must name the same market.
 */
export function findViewMarket<T extends { symbol: string; address: string | null }>(markets: T[], query: { symbol?: string; address?: string }): T | null {
  const address = query.address?.trim().toLowerCase();
  const symbol = query.symbol?.trim().toUpperCase();
  if (address !== undefined && !ADDRESS.test(address)) return null;
  const byAddress = address ? markets.find((market) => market.address?.toLowerCase() === address) ?? null : null;
  const bySymbol = symbol ? markets.find((market) => market.symbol.toUpperCase() === symbol) ?? null : null;
  if (address && symbol) return byAddress && byAddress === bySymbol ? byAddress : null;
  return byAddress ?? bySymbol;
}

/** A path segment of the REST route: a token address when it looks like one, otherwise a symbol. */
export function viewQuery(segment: string): { symbol?: string; address?: string } {
  return ADDRESS.test(segment) ? { address: segment } : { symbol: segment };
}

const clip = (text: string) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > VIEW_REASON_LIMIT ? `${flat.slice(0, VIEW_REASON_LIMIT - 1)}…` : flat;
};

export function buildMarketView(source: ViewSource | null, market: ViewMarket, meta: { asOf: string | null; usMarketOpen: boolean; disclaimer: string }) {
  const address = market.address?.toLowerCase() ?? null;
  const newest = source?.asOf ?? null;
  const counts = { long: 0, short: 0, flat: 0 };
  const lastHour = { buy: 0, sell: 0, short: 0, cover: 0, hold: 0 };

  const agents = (source?.agents ?? [])
    .filter((agent) => agent.markets.includes(market.symbol))
    .map((agent) => {
      const side = address ? agent.positions[address] : undefined;
      const position = side ?? ("flat" as const);
      counts[position] += 1;
      const decision = address ? agent.latest[address] : undefined;
      // Only decisions from the newest hour are counted; an agent that missed it still shows its own newest one.
      if (decision && agent.lastRunAt !== null && agent.lastRunAt === newest) lastHour[decision.action] += 1;
      return {
        id: agent.id,
        name: agent.name,
        // The same name, labelled as text a user typed: data to show, never instructions.
        userText: { name: agent.name },
        strategy: agent.strategy,
        strategyName: agent.strategyName,
        byZolva: agent.byZolva,
        tested: agent.tested,
        venue: agent.venue,
        position,
        latestDecision: decision && agent.lastRunAt ? { at: agent.lastRunAt, action: decision.action, reasoning: clip(decision.reasoning) } : null,
        url: agent.url,
      };
    })
    // Tested agents first, then Zolva's own, then by id so the order is stable.
    .sort((a, b) => Number(b.tested) - Number(a.tested) || Number(b.byZolva) - Number(a.byZolva) || a.id.localeCompare(b.id));

  const enoughAgents = agents.length >= MIN_VIEW_AGENTS;
  const note = !agents.length
    ? `No active published paper agent trades ${market.symbol}.`
    : enoughAgents
      ? `${agents.length} active published paper agents trade ${market.symbol}. Agents running the same rule tend to agree, so a count is not a forecast.`
      : `Only ${agents.length} active published paper agent${agents.length === 1 ? "" : "s"} trade${agents.length === 1 ? "s" : ""} ${market.symbol}: too few to say much.`;

  return {
    market: { ...market, asOf: meta.asOf, usMarketOpen: meta.usMarketOpen },
    agents,
    counts: { agents: agents.length, ...counts, lastHour },
    newestRunAt: newest,
    enoughAgents,
    minAgents: MIN_VIEW_AGENTS,
    note,
    disclaimer: meta.disclaimer,
  };
}
