import { describe, expect, it } from "vitest";

import { SIGNAL_SOURCE_AGENT_ID, type MarketDetail, type VolTrendDetail } from "../public-api/signals.ts";

import { TERMINAL_MARKETS, terminalMarketByAddress, terminalMarketOf, VOL_TREND_PROOF_PATH } from "./markets.ts";
import { badgeOf, buildSnapshot, panelHourKey, panelOf, secondsToNextPanel, signalView, tradesOnTerminalMarkets, type AgentInput } from "./panel.ts";

function detailRow(overrides: Partial<MarketDetail> = {}): MarketDetail {
  return {
    market: "BTC-PERP",
    address: "lighter:1",
    entry: "short",
    held: "short",
    price: 47_341,
    longChecks: [],
    shortChecks: [],
    reasoning: "Price is more than 3% under its 1,200 hour average and funding is positive. Short.",
    levels: { longAbove: 66_552, shortBelow: 60_796 },
    position: null,
    entrySize: null,
    funding: { annualPct: 8.25, shortsAllowed: true },
    ...overrides,
  };
}

const detail = (rows: MarketDetail[]): VolTrendDetail => ({ asOf: "2026-12-14T03:00:00.000Z", leverage: 2, grossExposurePct: 0, cashPct: 100, markets: rows });

const agent = (overrides: Partial<AgentInput> = {}): AgentInput => ({
  id: "a1",
  name: "Lab · Vol Trend Portfolio 2x",
  isHouse: true,
  live: false,
  tested: true,
  tokenAddresses: ["lighter:1", "lighter:0"],
  returnPct: 6.634,
  edge: 19.181,
  maxDrawdownPct: 5.814,
  copyable: false,
  ...overrides,
});

describe("terminal markets", () => {
  it("lists the 6 Vol Trend perps by Lighter market id", () => {
    expect(TERMINAL_MARKETS.map((market) => market.symbol)).toEqual(["BTC-PERP", "ETH-PERP", "SOL-PERP", "XRP-PERP", "NEAR-PERP", "ZEC-PERP"]);
    for (const market of TERMINAL_MARKETS) expect(market.tokenAddress).toBe(`lighter:${market.lighterMarketId}`);
  });

  it("resolves URL segments case-insensitively and nothing else", () => {
    expect(terminalMarketOf("btc-perp")?.lighterMarketId).toBe(1);
    expect(terminalMarketOf("HYPE-PERP")).toBeNull();
    expect(terminalMarketOf("BTC")).toBeNull();
    expect(terminalMarketByAddress("lighter:4")?.symbol).toBe("ZEC-PERP");
    expect(terminalMarketByAddress("lighter:2")).toBeNull();
  });

  it("links the regime to the signal source's proof page", () => {
    expect(VOL_TREND_PROOF_PATH).toBe(`/agents/${SIGNAL_SOURCE_AGENT_ID}/proof`);
  });
});

describe("signalView", () => {
  it("names the regime from what the rule holds", () => {
    const view = signalView(detailRow());
    expect(view.regime).toBe("Downtrend · short");
    expect(view.tone).toBe("short");
    // The short level is the average minus 3%.
    expect(view.average).toBeCloseTo(62_676.29, 1);
    expect(view.fundingAnnualPct).toBe(8.25);
  });

  it("falls back to this hour's entry when the rule holds nothing", () => {
    expect(signalView(detailRow({ held: "cash", entry: "long" })).regime).toBe("Uptrend · long signal");
    expect(signalView(detailRow({ held: "cash", entry: "none" }))).toMatchObject({ regime: "No clear trend · flat", tone: "flat" });
    expect(signalView(detailRow({ held: "long", entry: "none" }))).toMatchObject({ regime: "Uptrend · long", tone: "long" });
  });

  it("keeps missing levels as null", () => {
    expect(signalView(detailRow({ levels: { longAbove: null, shortBelow: null }, funding: null }))).toMatchObject({ average: null, fundingAnnualPct: null, shortsAllowed: null });
  });
});

describe("badgeOf", () => {
  it("puts live first, then Tested, then Lab experiments and community agents", () => {
    expect(badgeOf({ live: true, tested: false, isHouse: false })).toBe("Live");
    expect(badgeOf({ live: false, tested: true, isHouse: false })).toBe("Tested");
    expect(badgeOf({ live: false, tested: false, isHouse: true })).toBe("Experiment");
    expect(badgeOf({ live: false, tested: false, isHouse: false })).toBe("Community");
  });
});

describe("buildSnapshot", () => {
  const snapshot = buildSnapshot({
    detail: detail([detailRow(), detailRow({ market: "ETH-PERP", address: "lighter:0", held: "cash", entry: "none" })]),
    agents: [
      agent(),
      agent({ id: "live", name: "Vol Trend Portfolio 2x (live)", isHouse: false, live: true, tested: false, edge: 2 }),
      agent({ id: "u1", name: "XYZ BTC", isHouse: false, tested: false, tokenAddresses: ["lighter:1"], returnPct: -6.21, edge: 20.9 }),
      agent({ id: "h2", name: "Lab · Perps Spike Fade", tested: false, tokenAddresses: ["lighter:0"], edge: 47.55 }),
    ],
    positions: [
      { agentId: "a1", tokenAddress: "lighter:1", side: "short" },
      { agentId: "u1", tokenAddress: "lighter:0", side: "long" },
    ],
    trades: [
      { ts: 1_000, agentId: "a1", agentName: "Lab · Vol Trend Portfolio 2x", tokenAddress: "lighter:1", side: "short", price: 50_000, reasoning: "Below the average." },
      { ts: 5_000, agentId: "u1", agentName: "XYZ BTC", tokenAddress: "lighter:1", side: "buy", price: 47_000, reasoning: null },
      { ts: 3_000, agentId: "h2", agentName: "Lab · Perps Spike Fade", tokenAddress: "lighter:0", side: "cover", price: 1_500, reasoning: "Faded." },
    ],
    decisions: [
      { ts: 9_000, agentId: "a1", tokenAddress: "lighter:1", action: "hold", reasoning: "Keeps the short." },
      { ts: 9_000, agentId: "u1", tokenAddress: "lighter:1", action: "buy", reasoning: "Dip." },
      { ts: 9_000, agentId: "zz", tokenAddress: "lighter:1", action: "buy", reasoning: "Unknown agent." },
      { ts: 9_000, agentId: "a1", tokenAddress: "lighter:1", action: "rebalance", reasoning: "Not an action we show." },
    ],
    builtAt: 10_000,
    tradeHours: 168,
  });

  it("builds a panel for every terminal market", () => {
    expect(Object.keys(snapshot.markets)).toEqual(TERMINAL_MARKETS.map((market) => market.symbol));
    expect(snapshot.asOf).toBe("2026-12-14T03:00:00.000Z");
    expect(snapshot.markets["SOL-PERP"]).toEqual({ symbol: "SOL-PERP", signal: null, agents: [], decisions: [], trades: [] });
  });

  it("lists the agents on a market with side, badge and rounded numbers, live first", () => {
    const btc = snapshot.markets["BTC-PERP"].agents;
    expect(btc.map((row) => [row.name, row.badge, row.side])).toEqual([
      ["Vol Trend Portfolio 2x (live)", "Live", "flat"],
      ["Lab · Vol Trend Portfolio 2x", "Tested", "short"],
      ["XYZ BTC", "Community", "flat"],
    ]);
    expect(btc[1]).toMatchObject({ returnPct: 6.63, vsHoldingPts: 19.18, maxDrawdownPct: 5.81, proof: "/agents/a1/proof", copy: null });
    // Position side is per market: XYZ BTC is long ETH, not BTC.
    expect(snapshot.markets["ETH-PERP"].agents.find((row) => row.id === "u1")).toBeUndefined();
  });

  it("keeps known agents' decisions on the market, trades before holds", () => {
    const decisions = snapshot.markets["BTC-PERP"].decisions;
    expect(decisions.map((row) => [row.agentName, row.action, row.side])).toEqual([
      ["XYZ BTC", "buy", "flat"],
      ["Lab · Vol Trend Portfolio 2x", "hold", "short"],
    ]);
  });

  it("keeps each market's trades newest first with an empty reason instead of null", () => {
    expect(snapshot.markets["BTC-PERP"].trades.map((trade) => [trade.ts, trade.side, trade.reasoning])).toEqual([
      [5_000, "buy", ""],
      [1_000, "short", "Below the average."],
    ]);
    expect(snapshot.markets["ETH-PERP"].trades).toHaveLength(1);
  });

  it("summarises every market for the market list", () => {
    expect(snapshot.overview[0]).toEqual({ symbol: "BTC-PERP", held: "short", entry: "short", agents: 3 });
    expect(snapshot.overview[1]).toEqual({ symbol: "ETH-PERP", held: "cash", entry: "none", agents: 3 });
  });

  it("slices one market without the others", () => {
    const panel = panelOf(snapshot, "BTC-PERP");
    expect(panel?.market.symbol).toBe("BTC-PERP");
    expect(panel).not.toHaveProperty("markets");
    expect(panel?.overview).toHaveLength(6);
    expect(panelOf(snapshot, "HYPE-PERP")).toBeNull();
  });

  it("works without a signal source", () => {
    const empty = buildSnapshot({ detail: null, agents: [], positions: [], trades: [], decisions: [], builtAt: 1, tradeHours: 168 });
    expect(empty.asOf).toBeNull();
    expect(empty.overview.every((row) => row.held === "cash" && row.entry === "none")).toBe(true);
  });
});

describe("tradesOnTerminalMarkets", () => {
  it("maps activity rows to terminal markets by token address and drops the rest", () => {
    const addresses = new Map([
      ["BTC-PERP", "lighter:1"],
      ["HYPE-PERP", "lighter:2"],
    ]);
    const rows = [
      { ts: 1, agentId: "a", agentName: "A", symbol: "BTC-PERP", side: "short", price: 1, reasoning: null },
      { ts: 2, agentId: "a", agentName: "A", symbol: "HYPE-PERP", side: "buy", price: 1, reasoning: null },
      { ts: 3, agentId: "a", agentName: "A", symbol: "NVDA", side: "buy", price: 1, reasoning: null },
      { ts: 4, agentId: "a", agentName: "A", symbol: "BTC-PERP", side: "rebalance", price: 1, reasoning: null },
    ];
    expect(tradesOnTerminalMarkets(rows, addresses)).toEqual([{ ts: 1, agentId: "a", agentName: "A", tokenAddress: "lighter:1", side: "short", price: 1, reasoning: null }]);
  });
});

describe("panel hour bucket", () => {
  const hour = (h: number, minute: number) => Date.UTC(2026, 11, 14, h, minute) / 1000;

  it("rolls 12 minutes past the hour, after the hourly tick", () => {
    expect(panelHourKey(hour(3, 11))).toBe(panelHourKey(hour(2, 30)));
    expect(panelHourKey(hour(3, 12))).toBe(panelHourKey(hour(2, 30)) + 1);
  });

  it("caches until the next roll, at least a minute", () => {
    expect(secondsToNextPanel(hour(3, 12))).toBe(3600);
    expect(secondsToNextPanel(hour(4, 0))).toBe(12 * 60);
    expect(secondsToNextPanel(hour(4, 11) + 30)).toBe(60);
  });
});
