import { describe, expect, it } from "vitest";

import { VOL_TREND_1200_LS } from "../agents/house";
import { runHour, type AgentParams } from "../engine/engine";
import { volTrendSignals, type SignalMarketInput } from "./signals";

const HOURS = 1400;
const START = 1_790_000_000;

const params: AgentParams = {
  strategy: "custom",
  rules: VOL_TREND_1200_LS,
  maxPositionPct: 100,
  stopLossPct: 15,
  venue: "perps",
  sizing: { kind: "volTarget", targetPct: 20, hours: 720 },
  portfolio: { leverage: 2 },
};

/** A flat price of 100 for the whole window, then `last` in the newest hour, with a steady funding rate. */
function market(symbol: string, last: number, fundingRate = 0): SignalMarketInput {
  const closes = Array.from({ length: HOURS }, (_, hour) => (hour === HOURS - 1 ? last : 100 + Math.sin(hour / 7)));
  return { address: `addr-${symbol}`, symbol, closes, funding: closes.map(() => fundingRate) };
}

const run = (markets: SignalMarketInput[], held: Record<string, "long" | "short"> = {}) =>
  volTrendSignals({ params, markets, hours: HOURS, startTs: START, held });

describe("volTrendSignals", () => {
  it("says long when the price is far above its average, short when far below, none in the band", () => {
    const { markets } = run([market("UP", 130), market("DOWN", 70), market("BAND", 101)]);
    expect(markets.map((row) => [row.market, row.entry])).toEqual([
      ["UP", "long"],
      ["DOWN", "short"],
      ["BAND", "none"],
    ]);
  });

  it("does not short while funding is negative (shorts would pay longs)", () => {
    expect(run([market("DOWN", 70, -0.001)]).markets[0].entry).toBe("none");
    expect(run([market("DOWN", 70, 0.0001)]).markets[0].entry).toBe("short");
  });

  it("is exactly what runHour says for an empty state, so the signal cannot drift from the rule", () => {
    const rows = [market("UP", 130), market("DOWN", 70), market("BAND", 101)];
    const series = Object.fromEntries(rows.map((row) => [row.address, row.closes]));
    const funding = Object.fromEntries(rows.map((row) => [row.address, row.funding ?? []]));
    const direct = runHour({ cash: 1_000_000, positions: {} }, params, series, HOURS - 1, START + (HOURS - 1) * 3600, { funding });
    const wanted = new Map(direct.decisions.map((decision) => [decision.token, decision.action === "buy" ? "long" : decision.action === "short" ? "short" : "none"]));
    for (const row of run(rows).markets) expect(row.entry).toBe(wanted.get(`addr-${row.market}`));
  });

  it("reports what the paper twin holds, the newest price and the hour it is for", () => {
    const result = run([market("UP", 130), market("DOWN", 70)], { "addr-UP": "long" });
    expect(result.markets.map((row) => row.held)).toEqual(["long", "cash"]);
    expect(result.markets[0].price).toBe(130);
    expect(result.asOf).toBe(new Date((START + (HOURS - 1) * 3600) * 1000).toISOString());
  });

  it("passes the rule's checks through instead of interpreting them", () => {
    const [up] = run([market("UP", 130)]).markets;
    expect(up.longChecks.length).toBeGreaterThan(0);
    expect(up.longChecks[0]).toMatchObject({ left: 130, met: true });
  });

  it("copes with a market that has no price yet", () => {
    const empty: SignalMarketInput = { address: "addr-NEW", symbol: "NEW", closes: Array(HOURS).fill(null), funding: [] };
    const [row] = run([empty]).markets;
    expect(row).toMatchObject({ market: "NEW", entry: "none", price: null });
  });
});
