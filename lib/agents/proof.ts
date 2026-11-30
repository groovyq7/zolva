/**
 * Proof page v1 (/agents/[id]/proof): what an agent's live record looks like next to the backtest it was
 * launched on. Pure functions over the agent detail; nothing here reads the database.
 *
 * The backtest figures are fixed numbers from Research, not recomputed (docs/perps-research.md, "Many-coin
 * momentum portfolio", 2026-11-25). They stay as written even if the research is rerun: a rerun is a new
 * record with its own date.
 */

/** A portfolio agent is held to its backtest's worst drop plus this many points (docs/zolva-v2-plan.md, Pillar B guardrails). */
export const DROP_MARGIN_POINTS = 5;

export type BacktestRecord = {
  /** Where the numbers come from. */
  source: string;
  period: string;
  markets: string;
  leverage: number;
  /** Compound return a year, %. */
  yearlyPct: number;
  worstDropPct: number;
  yearsUp: string;
  /** What the test did and did not cover, in plain words. */
  caveat: string;
};

/** Vol Trend portfolio on the 6 Lighter perps Zolva lists, equal sleeves, L+S rule, 2x on the account. */
export const VOL_TREND_PORTFOLIO_2X: BacktestRecord = {
  source: "docs/perps-research.md, Many-coin momentum portfolio (2026-11-25)",
  period: "2021 to 2026",
  markets: "BTC, ETH, SOL, XRP, NEAR, ZEC perps",
  leverage: 2,
  yearlyPct: 45,
  worstDropPct: 20,
  yearsUp: "6 of 6",
  caveat:
    "Binance prices and funding, hourly closes, 0.05% a fill. These 6 coins include the ones the rule was tuned on, so the 19 coin test (+31% a year, worst drop 15%) is the more independent one.",
};

/** The backtest record that applies to an agent, or null when Research stored none for it. */
export function backtestFor(params: { portfolio?: { leverage: number }; venue?: string }): BacktestRecord | null {
  return params.portfolio && params.portfolio.leverage === VOL_TREND_PORTFOLIO_2X.leverage ? VOL_TREND_PORTFOLIO_2X : null;
}

/** Largest peak to trough fall of an equity series, in % (0 for fewer than 2 points). */
export function worstDropPct(equity: readonly number[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const value of equity) {
    peak = Math.max(peak, value);
    if (peak > 0) worst = Math.max(worst, ((peak - value) / peak) * 100);
  }
  return worst;
}

export type Proof = {
  hours: number;
  returnPct: number;
  holdReturnPct: number;
  liveDropPct: number;
  /** The drop at which the agent is paused: the backtest's worst drop plus the margin. Null without a backtest. */
  pauseAtPct: number | null;
  withinLimit: boolean | null;
};

/** The live (or paper) record against the backtest. `runs` are oldest first, as AgentDetail gives them. */
export function proofOf(runs: readonly { equity: number; holdEquity: number }[], backtest: BacktestRecord | null): Proof {
  const first = runs[0];
  const last = runs[runs.length - 1];
  const liveDropPct = worstDropPct(runs.map((run) => run.equity));
  const pauseAtPct = backtest ? backtest.worstDropPct + DROP_MARGIN_POINTS : null;
  return {
    hours: runs.length,
    returnPct: first && last && first.equity > 0 ? (last.equity / first.equity - 1) * 100 : 0,
    holdReturnPct: first && last && first.holdEquity > 0 ? (last.holdEquity / first.holdEquity - 1) * 100 : 0,
    liveDropPct,
    pauseAtPct,
    withinLimit: pauseAtPct === null ? null : liveDropPct <= pauseAtPct,
  };
}
