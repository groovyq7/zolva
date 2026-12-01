/**
 * The compact form of get_agent (MCP) and GET /api/public/v1/agents/{id}/compact, for clients that read
 * only the start of an answer (about 8,000 characters). A pure cut of the full public body, so it is
 * never loaded or cached on its own: the MCP tool and the REST route both start from the cached full body.
 *
 * What is kept: the agent and its settings, the fingerprint hash, positions, the newest trades and
 * decisions, and equity once a day. What is left out is named in `compact`, so a reader knows the lists
 * were cut and by how much.
 */
import type { publicAgentDetail } from "./format";

type AgentBody = ReturnType<typeof publicAgentDetail>;

/** How many of the newest trades and decisions the compact form keeps. */
export const COMPACT_AGENT_TRADES = 5;
export const COMPACT_AGENT_DECISIONS = 5;

export function compactAgentBody(body: AgentBody) {
  const { fingerprint, ...agent } = body.agent;
  // Trades come newest first.
  const trades = body.trades.slice(0, COMPACT_AGENT_TRADES);
  // Decisions are oldest first; the newest are the ones worth reading.
  const decisions = body.decisions.slice(-COMPACT_AGENT_DECISIONS).map(({ at, market, action, reasoning }) => ({ at, market, action, reasoning }));
  const daily = body.equity.filter((_, index, list) => (list.length - 1 - index) % 24 === 0);
  return {
    compact: {
      note: "Short form. Call without `compact` for every position, trade, decision with its explanation and checks, and the hourly equity.",
      tradesShown: trades.length,
      tradesTotal: body.trades.length,
      decisionsShown: decisions.length,
      decisionsTotal: body.decisions.length,
      equityEveryHours: 24,
    },
    agent: { ...agent, fingerprint: fingerprint ? { sha256: fingerprint.sha256, version: fingerprint.version, recordedAt: fingerprint.recordedAt, matches: fingerprint.matches } : null },
    positions: body.positions,
    trades,
    decisions,
    /** Equity once a day, ending on the newest hour: [time, agent value USD, holding USD]. */
    equity: daily,
    disclaimer: body.disclaimer,
  };
}
