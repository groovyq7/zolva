/**
 * GET /api/public/v1/signals/vol-trend: the state of the Vol Trend rule on the 6 Lighter perps of the
 * Vol Trend Portfolio 2x agent. Free and read-only (beta). Not a recommendation: it reports what that
 * rule says, and what the paper twin holds.
 *
 * The rule is never rewritten here: every answer comes from runHour with the agent's own parameters
 * (lib/engine/engine.ts), so the signal and the agent can never disagree about the rule.
 *
 * The rule has hysteresis (long above the average plus 3%, out only below the average), so one label per
 * market would be wrong in the band between the two. Two facts are reported instead:
 *   entry: what an agent with no position would do this hour (runHour on an empty state);
 *   held:  what the paper twin actually holds.
 *
 * Pure, so it is unit tested. Relative imports with .ts so scripts can import it too.
 */
import { runHour, type AgentParams, type AgentState, type Decision } from "../engine/engine.ts";
import type { RuleCheck } from "../engine/strategies.ts";

/** The paper twin of Vol Trend Portfolio 2x: the one place the signal's rules and markets come from. */
export const SIGNAL_SOURCE_AGENT_ID = "5ae87c74-4d8e-4f6d-86ab-25bdde995dea";

export type SignalMarketInput = {
  address: string;
  symbol: string;
  closes: (number | null)[];
  funding?: (number | null)[];
};

export type SignalInput = {
  params: AgentParams;
  /** The agent's markets, in the agent's order. */
  markets: SignalMarketInput[];
  /** Hours of data; the signal is for the newest hour, index hours - 1. */
  hours: number;
  /** Start of the first hour, unix seconds. */
  startTs: number;
  /** What the paper twin holds, by market address. */
  held: Record<string, "long" | "short">;
};

export type MarketSignal = {
  market: string;
  /** What an agent with no position would do this hour. none = nothing, including inside the band. */
  entry: "long" | "short" | "none";
  /** What the paper twin holds now. */
  held: "long" | "short" | "cash";
  /** The newest hourly close; null when the market has no price yet. */
  price: number | null;
  /** Conditions of the long entry, left = value now, right = what it must pass. Empty when not checked. */
  longChecks: RuleCheck[];
  /** Conditions of the short entry (price below the average minus 3%, funding filter). */
  shortChecks: RuleCheck[];
  /** The rule's own words for this hour. */
  reasoning: string;
};

export type VolTrendSignals = {
  /** Start of the hour the signal is for, ISO. */
  asOf: string;
  markets: MarketSignal[];
};

/** Empty state big enough that cash never blocks a signal: only the rule decides. */
const FLAT: AgentState = { cash: 1_000_000, positions: {} };

const entryOf = (action: Decision["action"]): MarketSignal["entry"] => (action === "buy" ? "long" : action === "short" ? "short" : "none");

export function volTrendSignals(input: SignalInput): VolTrendSignals {
  const index = input.hours - 1;
  const series: Record<string, (number | null)[]> = {};
  const funding: Record<string, (number | null)[]> = {};
  for (const market of input.markets) {
    series[market.address] = market.closes;
    funding[market.address] = market.funding ?? [];
  }
  const hourTime = input.startTs + index * 3600;
  const decisions = new Map(runHour(FLAT, input.params, series, index, hourTime, { funding }).decisions.map((decision) => [decision.token, decision]));

  return {
    asOf: new Date(hourTime * 1000).toISOString(),
    markets: input.markets.map((market) => {
      const decision = decisions.get(market.address);
      return {
        market: market.symbol,
        entry: decision ? entryOf(decision.action) : "none",
        held: input.held[market.address] ?? "cash",
        price: market.closes[index] ?? null,
        longChecks: decision?.checks ?? [],
        shortChecks: decision?.shortChecks ?? [],
        reasoning: decision?.reasoning ?? "No price for this market yet.",
      };
    }),
  };
}
