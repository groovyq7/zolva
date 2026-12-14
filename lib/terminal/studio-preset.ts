/**
 * "Make this an agent" on Zolva Terminal: the Studio opens on the Vol Trend rule shape (long above the average +3%,
 * out below it; short below the average −3% while 7 day funding is zero or positive, cover above the average or when
 * funding turns negative) for the one perp the terminal shows, on paper, with the Tested volatility target (20%),
 * stop (15%) and max position (100%) from lib/agents/tested.ts. Login is asked for only at launch, as in any Studio visit.
 *
 * Limit (2026-12-14): the real Vol Trend reads a 1,200 hour average, but the Studio and agent creation only accept
 * averages up to 168 hours (MAX_LOOKBACK_HOURS and the sma periods in lib/engine/rules.ts, which the terminal does
 * not change), and volatility sizing over 72 or 168 hours (USER_SIZING in lib/agents/position-settings.ts) where
 * Vol Trend uses 720. So the preset uses the Studio's longest windows, 168 hours, and says plainly that it is not
 * the Tested rule. Switching to the real rule needs the engine to accept a 1,200 hour average first (owner decision).
 *
 * Pure, so it is unit tested.
 */
import type { StudioTemplate } from "../../components/app/Studio.tsx";
import { copyBlock } from "../agents/copy.ts";
import { VOL_TREND_1200_LS } from "../agents/house.ts";
import { parseRules, type Indicator, type Rules } from "../engine/rules.ts";
import { SIGNAL_SOURCE_AGENT_ID } from "../public-api/signals.ts";

import { terminalMarketOf } from "./markets.ts";

/** The longest average the Studio can set. */
export const STUDIO_AVERAGE_HOURS = 168;

/** The Studio link for a terminal market. */
export const volTrendStudioHref = (symbol: string) => `/studio?preset=vol-trend&market=${encodeURIComponent(symbol)}`;

export const VOL_TREND_STUDIO_NOTE = `Vol Trend itself reads a 1,200 hour average and 30 days of volatility. The Studio's longest are ${STUDIO_AVERAGE_HOURS} hours (7 days), so this starts from the same rule on those windows. It is not the Tested version.`;

/** VOL_TREND_1200_LS with every 1,200 hour average swapped for the Studio's longest; everything else unchanged. */
export function studioVolTrendRules(): Rules {
  const swap = (side: Indicator | { kind: "value"; value: number }) => (side.kind === "sma" && "hours" in side ? { ...side, hours: STUDIO_AVERAGE_HOURS } : { ...side });
  const rules = structuredClone(VOL_TREND_1200_LS);
  for (const group of [rules.entry, rules.exit, rules.shortEntry, rules.shortExit]) {
    if (!group) continue;
    group.conditions = group.conditions.map((condition) => ({ ...condition, left: swap(condition.left) as typeof condition.left, right: swap(condition.right) as typeof condition.right }));
  }
  return rules;
}

/**
 * The Studio template for `?preset=vol-trend&market=<symbol>`, or null for a market the terminal does not list.
 * The "Starting from the rules of" line links to the Vol Trend portfolio agent, whose rule this is shaped on.
 */
export function volTrendTemplate(market: string): StudioTemplate | null {
  const entry = terminalMarketOf(market);
  if (!entry) return null;
  return {
    id: SIGNAL_SOURCE_AGENT_ID,
    name: "Lab · Vol Trend Portfolio 2x",
    note: VOL_TREND_STUDIO_NOTE,
    strategy: "custom",
    venue: "perps",
    rules: studioVolTrendRules(),
    symbols: [entry.symbol],
    maxPositionPct: 100,
    stopLossPct: 15,
    sizing: { kind: "volTarget", targetPct: 20, hours: STUDIO_AVERAGE_HOURS },
    leverage: null,
  };
}

/**
 * Whether "Copy to Studio" (/studio?from=<id>) would rebuild this agent as it trades: the same checks as the agent
 * pages (copyBlock: paper, published, a Studio strategy, Studio sizing and leverage), plus custom rules the Studio
 * accepts. Without that last check a 1,200 hour rule would open an empty Studio. Live agents are never copied.
 */
export function canCopyToStudio(agent: {
  live: boolean;
  strategy: string;
  venue: "spot" | "perps";
  tokenAddresses: string[];
  params: { rules?: unknown; sizing?: unknown; leverage?: unknown };
}): boolean {
  // copyBlock reads only how many markets there are, so symbols are not needed here.
  const summary = { live: agent.live, published: true, strategy: agent.strategy, venue: agent.venue, tokens: agent.tokenAddresses.map((address) => ({ address, symbol: "" })) };
  if (copyBlock(summary as Parameters<typeof copyBlock>[0], { ...agent.params, venue: agent.venue }) !== null) return false;
  return agent.strategy !== "custom" || parseRules(agent.params.rules, { venue: agent.venue }).rules !== null;
}
