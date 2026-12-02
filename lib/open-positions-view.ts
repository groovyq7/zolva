/**
 * The /activity "Open positions" By market view: the same positions grouped per market, to show which way
 * the agents lean. Pure and client-safe, so the component can regroup as filters change and it is tested.
 */
import type { OpenPosition } from "@/lib/data/open-positions";

export type MarketLean = {
  symbol: string;
  venue: "spot" | "perps";
  long: number;
  short: number;
  /** Distinct agents holding this market (an agent holds a market once). */
  agents: number;
  /** Of those, Zolva Lab research agents: they often run the same rule, so they move together. */
  lab: number;
  /** Mean unrealised P&L per position, in %. */
  avgPnlPct: number;
  pnlUsd: number;
};

/** Most held markets first, then by name. */
export function groupByMarket(positions: readonly OpenPosition[]): MarketLean[] {
  const rows = new Map<string, MarketLean & { agentIds: Set<string>; labIds: Set<string>; pctSum: number; count: number }>();
  for (const position of positions) {
    const row =
      rows.get(position.symbol) ??
      { symbol: position.symbol, venue: position.venue, long: 0, short: 0, agents: 0, lab: 0, avgPnlPct: 0, pnlUsd: 0, agentIds: new Set<string>(), labIds: new Set<string>(), pctSum: 0, count: 0 };
    if (position.side === "short") row.short += 1;
    else row.long += 1;
    row.agentIds.add(position.agentId);
    if (position.isLab) row.labIds.add(position.agentId);
    row.pctSum += position.pnlPct;
    row.count += 1;
    row.pnlUsd += position.pnlUsd;
    rows.set(position.symbol, row);
  }
  return [...rows.values()]
    .map(({ agentIds, labIds, pctSum, count, ...row }) => ({ ...row, agents: agentIds.size, lab: labIds.size, avgPnlPct: count ? pctSum / count : 0 }))
    .sort((a, b) => b.agents - a.agents || a.symbol.localeCompare(b.symbol));
}
