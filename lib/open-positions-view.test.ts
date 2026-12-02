import { describe, expect, it } from "vitest";

import type { OpenPosition } from "@/lib/data/open-positions";

import { groupByMarket } from "./open-positions-view";

const position = (overrides: Partial<OpenPosition>): OpenPosition => ({
  agentId: "a1",
  agentName: "Agent",
  owner: "0x1",
  isHouse: false,
  isLab: false,
  paused: false,
  venue: "perps",
  symbol: "BTC-PERP",
  side: "short",
  quantity: 1,
  entryPrice: 100,
  price: 95,
  openedAt: null,
  valueUsd: 105,
  pnlUsd: 5,
  pnlPct: 5,
  ...overrides,
});

describe("groupByMarket", () => {
  const rows = groupByMarket([
    position({ agentId: "a1", isLab: true }),
    position({ agentId: "a2", isLab: true, pnlUsd: -2, pnlPct: -2 }),
    position({ agentId: "a3", side: "long", pnlUsd: 1, pnlPct: 1 }),
    position({ agentId: "a1", symbol: "ETH-PERP", isLab: true }),
    position({ agentId: "a4", symbol: "NVDA", venue: "spot", side: "long", pnlUsd: 3, pnlPct: 3 }),
  ]);

  it("counts long and short positions, distinct agents and Lab agents per market", () => {
    expect(rows[0]).toMatchObject({ symbol: "BTC-PERP", venue: "perps", long: 1, short: 2, agents: 3, lab: 2, pnlUsd: 4 });
    expect(rows[0].avgPnlPct).toBeCloseTo(4 / 3, 6);
  });

  it("puts the most held markets first, then by name", () => {
    expect(rows.map((row) => row.symbol)).toEqual(["BTC-PERP", "ETH-PERP", "NVDA"]);
  });

  it("is empty for no positions", () => {
    expect(groupByMarket([])).toEqual([]);
  });
});
