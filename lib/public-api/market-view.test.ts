import { describe, expect, it } from "vitest";

import { buildMarketView, findViewMarket, MIN_VIEW_AGENTS, VIEW_REASON_LIMIT, viewQuery, type ViewSource, type ViewSourceAgent } from "./market-view";

const NVDA = "0x1111111111111111111111111111111111111111";
const CLONE = "0x2222222222222222222222222222222222222222";
const ETH = "0x3333333333333333333333333333333333333333";
const HOUR = "2026-12-17T10:00:00.000Z";
const EARLIER = "2026-12-17T09:00:00.000Z";

const markets = [
  { symbol: "NVDA", address: NVDA },
  { symbol: "ETH", address: ETH },
  { symbol: "BTC-PERP", address: null },
];

const agent = (overrides: Partial<ViewSourceAgent>): ViewSourceAgent => ({
  id: "a",
  name: "Agent",
  strategy: "momentum",
  strategyName: "Momentum",
  byZolva: false,
  tested: false,
  venue: "spot",
  markets: ["NVDA"],
  lastRunAt: HOUR,
  url: "https://zolvaagent.app/agents/a",
  positions: {},
  latest: {},
  ...overrides,
});

const meta = { asOf: HOUR, usMarketOpen: true, disclaimer: "Paper trading." };
const nvda = { symbol: "NVDA", name: "NVIDIA", address: NVDA, venue: "spot" as const, assetClass: "stock", priceUsd: 180, url: "https://zolvaagent.app/markets/NVDA" };

describe("findViewMarket", () => {
  it("matches an address exactly, not case sensitive", () => {
    expect(findViewMarket(markets, { address: NVDA.toUpperCase().replace("0X", "0x") })?.symbol).toBe("NVDA");
  });

  it("does not match a clone address that is not on the list", () => {
    expect(findViewMarket(markets, { address: CLONE })).toBeNull();
  });

  it("matches a symbol, not case sensitive", () => {
    expect(findViewMarket(markets, { symbol: "btc-perp" })?.symbol).toBe("BTC-PERP");
  });

  it("refuses an address and a symbol that name different markets", () => {
    expect(findViewMarket(markets, { address: NVDA, symbol: "ETH" })).toBeNull();
    expect(findViewMarket(markets, { address: NVDA, symbol: "nvda" })?.symbol).toBe("NVDA");
  });

  it("refuses a malformed address", () => {
    expect(findViewMarket(markets, { address: "0x1234" })).toBeNull();
  });
});

describe("viewQuery", () => {
  it("reads a path segment as an address or a symbol", () => {
    expect(viewQuery(NVDA)).toEqual({ address: NVDA });
    expect(viewQuery("NVDA")).toEqual({ symbol: "NVDA" });
  });
});

describe("buildMarketView", () => {
  const source: ViewSource = {
    asOf: HOUR,
    agents: [
      agent({ id: "b", positions: { [NVDA]: "long" }, latest: { [NVDA]: { action: "hold", reasoning: "Still above   the average." } } }),
      agent({ id: "c", tested: true, latest: { [NVDA]: { action: "buy", reasoning: "Crossed up." } } }),
      agent({ id: "d", lastRunAt: EARLIER, latest: { [NVDA]: { action: "sell", reasoning: "Stop loss." } } }),
      agent({ id: "e", markets: ["ETH"], positions: { [ETH]: "long" } }),
    ],
  };

  it("lists only the agents trading the market, Tested first, with position and newest decision", () => {
    const view = buildMarketView(source, nvda, meta);
    expect(view.agents.map((row) => row.id)).toEqual(["c", "b", "d"]);
    expect(view.agents[1]).toMatchObject({ position: "long", latestDecision: { at: HOUR, action: "hold", reasoning: "Still above the average." } });
    expect(view.agents[0]).toMatchObject({ position: "flat", tested: true });
  });

  it("counts positions over every agent and the last hour only over agents that ran in the newest hour", () => {
    const view = buildMarketView(source, nvda, meta);
    expect(view.counts).toEqual({ agents: 3, long: 1, short: 0, flat: 2, lastHour: { buy: 1, sell: 0, short: 0, cover: 0, hold: 1 } });
    expect(view.agents.find((row) => row.id === "d")?.latestDecision).toEqual({ at: EARLIER, action: "sell", reasoning: "Stop loss." });
    expect(view.enoughAgents).toBe(true);
  });

  it("says when too few agents trade it, and carries no recommendation", () => {
    const view = buildMarketView({ asOf: HOUR, agents: [source.agents[0]] }, nvda, meta);
    expect(view.enoughAgents).toBe(false);
    expect(view.minAgents).toBe(MIN_VIEW_AGENTS);
    expect(view.note).toMatch(/too few/);
    expect(view).not.toHaveProperty("recommendation");
    expect(view.disclaimer).toBe("Paper trading.");
  });

  it("handles a market nobody trades and a missing source", () => {
    expect(buildMarketView(null, nvda, meta)).toMatchObject({ agents: [], counts: { agents: 0 }, note: "No active published paper agent trades NVDA." });
  });

  it("clips long reasons", () => {
    const long = "x".repeat(VIEW_REASON_LIMIT + 50);
    const view = buildMarketView({ asOf: HOUR, agents: [agent({ latest: { [NVDA]: { action: "hold", reasoning: long } } })] }, nvda, meta);
    expect(view.agents[0].latestDecision?.reasoning).toHaveLength(VIEW_REASON_LIMIT);
  });

  it("labels the agent name as user text", () => {
    const view = buildMarketView({ asOf: HOUR, agents: [agent({ name: "Chip Breakout" })] }, nvda, meta);
    expect(view.agents[0].userText).toEqual({ name: "Chip Breakout" });
  });
});
