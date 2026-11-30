import { describe, expect, it } from "vitest";

import { backtestFor, DROP_MARGIN_POINTS, proofOf, VOL_TREND_PORTFOLIO_2X, worstDropPct } from "./proof";

describe("worstDropPct", () => {
  it("is the largest peak to trough fall, not the fall from the start", () => {
    expect(worstDropPct([100, 120, 90, 110, 130, 117])).toBeCloseTo(25, 6);
  });
  it("is 0 for a rising, flat, empty or single point series", () => {
    expect(worstDropPct([100, 110, 120])).toBe(0);
    expect(worstDropPct([100, 100])).toBe(0);
    expect(worstDropPct([])).toBe(0);
    expect(worstDropPct([100])).toBe(0);
  });
});

describe("backtestFor", () => {
  it("has a record for the 2x Vol Trend portfolio only", () => {
    expect(backtestFor({ portfolio: { leverage: 2 } })).toBe(VOL_TREND_PORTFOLIO_2X);
    expect(backtestFor({ portfolio: { leverage: 3 } })).toBeNull();
    expect(backtestFor({})).toBeNull();
  });
});

describe("proofOf", () => {
  const runs = [
    { equity: 500, holdEquity: 500 },
    { equity: 540, holdEquity: 510 },
    { equity: 486, holdEquity: 490 },
  ];

  it("measures the return, the hold return and the live drop", () => {
    const proof = proofOf(runs, VOL_TREND_PORTFOLIO_2X);
    expect(proof.hours).toBe(3);
    expect(proof.returnPct).toBeCloseTo(-2.8, 6);
    expect(proof.holdReturnPct).toBeCloseTo(-2, 6);
    expect(proof.liveDropPct).toBeCloseTo(10, 6);
  });

  it("holds the agent to the backtest's worst drop plus the margin", () => {
    expect(proofOf(runs, VOL_TREND_PORTFOLIO_2X).pauseAtPct).toBe(VOL_TREND_PORTFOLIO_2X.worstDropPct + DROP_MARGIN_POINTS);
    expect(proofOf(runs, VOL_TREND_PORTFOLIO_2X).withinLimit).toBe(true);
    expect(proofOf([{ equity: 100, holdEquity: 100 }, { equity: 70, holdEquity: 100 }], VOL_TREND_PORTFOLIO_2X).withinLimit).toBe(false);
  });

  it("says nothing about a limit when there is no backtest, and copes with no runs", () => {
    expect(proofOf(runs, null)).toMatchObject({ pauseAtPct: null, withinLimit: null });
    expect(proofOf([], null)).toMatchObject({ hours: 0, returnPct: 0, holdReturnPct: 0, liveDropPct: 0 });
  });
});
