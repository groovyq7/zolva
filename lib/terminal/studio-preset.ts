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
import { VOL_TREND_1200_LS } from "../agents/house.ts";
import type { Indicator, Rules } from "../engine/rules.ts";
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
