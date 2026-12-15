import { describe, expect, it } from "vitest";

import { candlesUrl, fillSecond, formatPrice, markersFor, ownMarkersFor, timeframeOf, toBars, withLivePrice } from "./chart.ts";
import type { TradeView } from "./panel.ts";
import { canCopyToStudio, studioVolTrendRules, volTrendStudioHref, volTrendTemplate } from "./studio-preset.ts";
import { VOL_TREND_1200_LS } from "../agents/house.ts";
import { parsePositionSettings } from "../agents/position-settings.ts";
import { isTested } from "../agents/tested.ts";
import { parseRules } from "../engine/rules.ts";

const H = 3600;
const trade = (overrides: Partial<TradeView>): TradeView => ({ ts: 10 * H, agentId: "a", agentName: "Agent A", side: "short", price: 100, reasoning: "Why.", ...overrides });

describe("candles", () => {
  it("asks Lighter for the newest bars of a timeframe", () => {
    const now = Date.UTC(2026, 11, 14, 5);
    const url = new URL(candlesUrl(1, "4h", now));
    expect(url.origin + url.pathname).toBe("https://api.rh.lighter.xyz/api/v1/candles");
    expect(url.searchParams.get("market_id")).toBe("1");
    expect(url.searchParams.get("resolution")).toBe("4h");
    expect(Number(url.searchParams.get("end_timestamp"))).toBe(now);
    expect(Number(url.searchParams.get("start_timestamp"))).toBe(now - 359 * 4 * H * 1000);
    expect(timeframeOf("nope").id).toBe("1h");
  });

  it("turns Lighter's body into sorted, unique bars in seconds", () => {
    const body = {
      c: [
        { t: 7_200_000, o: 2, h: 3, l: 1, c: 2.5 },
        { t: 3_600_000, o: 1, h: 2, l: 0.5, c: 2 },
        { t: 7_200_000, o: 2, h: 3.5, l: 1, c: 3 },
        { t: 10_800_000, o: 0, h: 3, l: 1, c: 2 },
      ],
    };
    expect(toBars(body)).toEqual([
      { time: 3600, open: 1, high: 2, low: 0.5, close: 2 },
      { time: 7200, open: 2, high: 3.5, low: 1, close: 3 },
    ]);
    expect(toBars(null)).toEqual([]);
  });

  it("folds a live price into the newest bar or opens the next one", () => {
    const bars = [{ time: 3600, open: 10, high: 11, low: 9, close: 10 }];
    expect(withLivePrice(bars, 12, 3600 + 100, 3600)).toEqual([{ time: 3600, open: 10, high: 12, low: 9, close: 12 }]);
    expect(withLivePrice(bars, 8, 7200 + 5, 3600)).toEqual([...bars, { time: 7200, open: 10, high: 10, low: 8, close: 8 }]);
    expect(withLivePrice(bars, 0, 3700, 3600)).toBe(bars);
  });
});

describe("markersFor", () => {
  it("puts a trade on the bar holding the end of its candle hour", () => {
    expect(fillSecond(10 * H)).toBe(11 * H - 1);
    // 1h bars: the trade's own hour.
    expect(markersFor([trade({})], H, 0, 100 * H).map((marker) => marker.time)).toEqual([10 * H]);
    // 15m bars: the last quarter of that hour.
    expect(markersFor([trade({})], 900, 0, 100 * H).map((marker) => marker.time)).toEqual([10 * H + 2700]);
    // 4h bars: the 8:00-12:00 bar.
    expect(markersFor([trade({})], 4 * H, 0, 100 * H).map((marker) => marker.time)).toEqual([8 * H]);
  });

  it("merges same-side trades on one bar, keeps sides apart and sorts by time", () => {
    const markers = markersFor(
      [trade({ agentName: "B" }), trade({ agentName: "A" }), trade({ side: "cover", agentName: "C" }), trade({ ts: 2 * H, side: "buy" }), trade({ ts: 3 * H, side: "sell" })],
      H,
      0,
      100 * H,
    );
    expect(markers.map((marker) => [marker.time / H, marker.side, marker.text, marker.position])).toEqual([
      [2, "buy", "L", "belowBar"],
      [3, "sell", "X", "aboveBar"],
      [10, "cover", "C", "belowBar"],
      [10, "short", "S2", "aboveBar"],
    ]);
    expect(markers[3].trades.map((row) => row.agentName)).toEqual(["A", "B"]);
  });

  it("drops markers outside the loaded bars", () => {
    expect(markersFor([trade({ ts: 2 * H }), trade({ ts: 50 * H })], H, 5 * H, 20 * H)).toEqual([]);
  });
});

describe("formatPrice", () => {
  it("uses the market's decimals", () => {
    expect(formatPrice(47340.94, 1)).toBe("47,340.9");
    expect(formatPrice(0.78345, 4)).toBe("0.7835");
    expect(formatPrice(null, 2)).toBe("–");
  });
});

describe("volTrendTemplate", () => {
  it("prefills the Vol Trend rule shape on one terminal perp, on the Studio's longest windows", () => {
    const template = volTrendTemplate("eth-perp");
    expect(template).toMatchObject({ strategy: "custom", venue: "perps", symbols: ["ETH-PERP"], maxPositionPct: 100, stopLossPct: 15, leverage: null, sizing: { kind: "volTarget", targetPct: 20, hours: 168 } });
    expect(template?.note).toContain("not the Tested version");
    // Same conditions as VOL_TREND_1200_LS, with the 1,200 hour average swapped for 168 hours.
    expect(JSON.stringify(template?.rules)).toBe(JSON.stringify(VOL_TREND_1200_LS).replaceAll('"hours":1200', '"hours":168'));
    expect(VOL_TREND_1200_LS.entry.conditions[0].right).toMatchObject({ hours: 1200 });
    // The Studio and agent creation accept it (the 1,200 hour original is refused there)...
    expect(parseRules(template?.rules, { venue: "perps" }).rules).not.toBeNull();
    expect(parseRules(VOL_TREND_1200_LS, { venue: "perps" }).rules).toBeNull();
    expect(parsePositionSettings({ sizing: template?.sizing, leverage: template?.leverage }, { strategy: "custom", perps: true, live: false }).ok).toBe(true);
    // ...and it is honestly not a Tested agent.
    expect(
      isTested({
        strategy: "custom",
        venue: "perps",
        symbols: template!.symbols,
        params: { rules: template!.rules, sizing: template!.sizing, stop_loss_pct: template!.stopLossPct, max_position_pct: template!.maxPositionPct },
      }),
    ).toBe(false);
  });

  it("refuses markets the terminal does not list", () => {
    expect(volTrendTemplate("HYPE-PERP")).toBeNull();
    expect(volTrendStudioHref("BTC-PERP")).toBe("/studio?preset=vol-trend&market=BTC-PERP");
  });
});

describe("canCopyToStudio", () => {
  const base = { live: false, strategy: "custom", venue: "perps" as const, tokenAddresses: ["lighter:1"] };
  it("copies a paper agent whose rules and sizing the Studio can set", () => {
    expect(canCopyToStudio({ ...base, params: { rules: studioVolTrendRules(), sizing: { kind: "volTarget", targetPct: 20, hours: 168 } } })).toBe(true);
  });
  it("does not copy the real Vol Trend (1,200 hour average, 720 hour sizing) or live agents", () => {
    expect(canCopyToStudio({ ...base, params: { rules: VOL_TREND_1200_LS } })).toBe(false);
    expect(canCopyToStudio({ ...base, params: { rules: studioVolTrendRules(), sizing: { kind: "volTarget", targetPct: 20, hours: 720 } } })).toBe(false);
    expect(canCopyToStudio({ ...base, live: true, params: { rules: studioVolTrendRules() } })).toBe(false);
  });
});

describe("ownMarkersFor", () => {
  it("groups the user's fills per bar and side with a size-weighted price, inside the bars shown", () => {
    const fills = [
      { ts: 1000, side: "buy" as const, size: 0.0001, price: 100 },
      { ts: 1500, side: "buy" as const, size: 0.0003, price: 200 },
      { ts: 1700, side: "sell" as const, size: 0.0002, price: 150 },
      { ts: 9000, side: "sell" as const, size: 1, price: 1 },
    ];
    const markers = ownMarkersFor(fills, 900, 900, 1800);
    expect(markers).toEqual([
      { time: 900, side: "buy", position: "belowBar", size: 0.0004, price: 175, count: 2, ts: 1000 },
      { time: 900, side: "sell", position: "aboveBar", size: 0.0002, price: 150, count: 1, ts: 1700 },
    ]);
  });
});
