import { describe, expect, it } from "vitest";

import type { LighterMarket } from "../live/lighter.ts";
import { decodeFunctionData, erc20Abi } from "viem";

import {
  parseAccountFills,
  depositCalls,
  EXPIRY_MS,
  freeKeySlot,
  KEY_SLOTS,
  LIGHTER_FUNDS,
  MAX_ORDER_USD,
  ORDER_TYPE,
  parseOpenOrders,
  parseOwnedAccounts,
  planClose,
  planTicket,
  sendError,
  signingCall,
  TIF,
  TX,
  usdgRaw,
  withdrawArgs,
} from "./lighter-trade.ts";

// BTC-PERP on Lighter RH: 5 size decimals, 1 price decimal, $10 minimum.
const BTC: LighterMarket = { marketId: 1, symbol: "BTC-PERP", status: "active", sizeDecimals: 5, priceDecimals: 1, minBase: 0.0002, minQuote: 10, lastPrice: 50_000 };

describe("key slots", () => {
  it("never uses Lighter's own slots and takes the first free high slot", () => {
    expect(KEY_SLOTS).not.toContain(0);
    expect(KEY_SLOTS).not.toContain(3);
    expect(KEY_SLOTS).not.toContain(157);
    expect(KEY_SLOTS).not.toContain(255);
    expect(freeKeySlot({ api_keys: [{ api_key_index: 0 }, { api_key_index: 1 }] })).toBe(200);
    expect(freeKeySlot({ api_keys: [{ api_key_index: 200 }, { api_key_index: 201 }] })).toBe(202);
  });
  it("returns null without a key list", () => {
    expect(freeKeySlot({ code: 21109 })).toBeNull();
  });
});

describe("parsing", () => {
  it("reads owned accounts and open orders", () => {
    expect(parseOwnedAccounts({ sub_accounts: [{ index: 712, collateral: "513.14" }, { index: "x" }] })).toEqual([{ index: 712, collateral: 513.14 }]);
    const orders = parseOpenOrders({
      orders: [
        { order_index: "281474976710999", market_index: 1, is_ask: true, type: "limit", price: "51000.0", trigger_price: "0", remaining_base_amount: "0.01", reduce_only: false },
        { order_index: 12, market_index: 1, is_ask: 0, type: 2, price: "48000", trigger_price: "48500", remaining_base_amount: "0", reduce_only: 1 },
      ],
    });
    expect(orders[0]).toMatchObject({ orderIndex: "281474976710999", side: "sell", kind: "Limit", price: 51000, remainingBase: 0.01, reduceOnly: false });
    expect(orders[1]).toMatchObject({ orderIndex: "12", side: "buy", kind: "Stop loss", triggerPrice: 48500, reduceOnly: true });
  });
  it("makes Lighter's refusals readable", () => {
    expect(sendError({ code: 200 })).toBeNull();
    expect(sendError({ code: 21733, message: "restricted jurisdiction" })).toBe("Lighter does not accept orders from your location.");
    expect(sendError({ code: 21701, message: "invalid base amount" })).toBe("Lighter refused it: invalid base amount");
  });
});

describe("planTicket", () => {
  it("plans a market buy with a 1% worst price, size rounded down", () => {
    const plan = planTicket({ side: "buy", type: "market", sizeUsd: 100, reduceOnly: false }, BTC);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    expect(plan.orders).toHaveLength(1);
    expect(plan.orders[0]).toMatchObject({ baseAmount: 200, price: 505000, isAsk: 0, orderType: ORDER_TYPE.market, timeInForce: TIF.ioc, expiry: 0, reduceOnly: 0 });
    expect(plan.base).toBe(0.002);
  });
  it("plans a post-only limit sell that rests (expiry set)", () => {
    const plan = planTicket({ side: "sell", type: "limit", sizeUsd: 102, limitPrice: 51_000, postOnly: true, reduceOnly: false }, BTC);
    expect(plan.ok && plan.orders[0]).toMatchObject({ price: 510000, isAsk: 1, orderType: ORDER_TYPE.limit, timeInForce: TIF.postOnly, expiry: -1 });
  });
  it("attaches stop loss and take profit as base-0 reduce-only children on the other side", () => {
    const plan = planTicket({ side: "buy", type: "market", sizeUsd: 100, reduceOnly: false, stopLoss: 48_000, takeProfit: 55_000 }, BTC);
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const [, stop, take] = plan.orders;
    expect(stop).toMatchObject({ orderType: ORDER_TYPE.stopLoss, isAsk: 1, reduceOnly: 1, baseAmount: 0, triggerPrice: 480000, timeInForce: TIF.ioc });
    expect(take).toMatchObject({ orderType: ORDER_TYPE.takeProfit, isAsk: 1, reduceOnly: 1, baseAmount: 0, triggerPrice: 550000 });
  });
  it("refuses protective prices on the wrong side, too large or too small orders", () => {
    expect(planTicket({ side: "buy", type: "market", sizeUsd: 100, reduceOnly: false, stopLoss: 52_000 }, BTC)).toMatchObject({ ok: false });
    expect(planTicket({ side: "sell", type: "market", sizeUsd: 100, reduceOnly: false, takeProfit: 52_000 }, BTC)).toMatchObject({ ok: false });
    expect(planTicket({ side: "buy", type: "market", sizeUsd: MAX_ORDER_USD + 1, reduceOnly: false }, BTC)).toMatchObject({ ok: false });
    expect(planTicket({ side: "buy", type: "market", sizeUsd: 5, reduceOnly: false }, BTC)).toMatchObject({ ok: false });
    expect(planTicket({ side: "buy", type: "limit", sizeUsd: 100, reduceOnly: false }, BTC)).toMatchObject({ ok: false });
  });
  it("closes a short with a reduce-only market buy of its full size", () => {
    const plan = planClose(-0.0123, BTC);
    expect(plan.ok && plan.orders[0]).toMatchObject({ baseAmount: 1230, isAsk: 0, reduceOnly: 1, orderType: ORDER_TYPE.market, price: 505000 });
  });
});

describe("signingCall", () => {
  const now = 1_800_000_000_000;
  it("signs a lone order with CreateOrder", () => {
    const plan = planTicket({ side: "buy", type: "market", sizeUsd: 100, reduceOnly: false }, BTC);
    if (!plan.ok) throw new Error(plan.reason);
    const call = signingCall(712, plan.orders, 9, 1000, now);
    expect(call).toEqual({ fn: "_signCreateOrder", txType: TX.createOrder, args: [712, 1, 1000, "200", "505000", 0, 1, 0, 0, "0", 0, 9] });
  });
  it("groups an entry with both protections as OTOCO, children sharing one expiry", () => {
    const plan = planTicket({ side: "buy", type: "limit", limitPrice: 49_000, sizeUsd: 98, reduceOnly: false, stopLoss: 47_000, takeProfit: 53_000 }, BTC);
    if (!plan.ok) throw new Error(plan.reason);
    const call = signingCall(712, plan.orders, 9, 1000, now);
    expect(call.fn).toBe("_signCreateGroupedOrders");
    expect(call.txType).toBe(TX.createGroupedOrders);
    expect(call.args.slice(0, 3)).toEqual([712, 3, 3]);
    expect(call.args).toHaveLength(3 + 30 + 1);
    const expiries = [12, 22, 32].map((index) => call.args[index]);
    expect(new Set(expiries)).toEqual(new Set([now + EXPIRY_MS]));
    expect(call.args.at(-1)).toBe(9);
    expect([5, 15, 25].map((index) => call.args[index])).toEqual(["200", "0", "0"]);
  });
});

describe("funds", () => {
  it("reads USDG amounts in 6 decimals", () => {
    expect(usdgRaw("25")).toBe(25_000_000n);
    expect(usdgRaw("1.5")).toBe(1_500_000n);
    expect(usdgRaw("0")).toBeNull();
    expect(usdgRaw("1.1234567")).toBeNull();
    expect(usdgRaw("-3")).toBeNull();
    expect(usdgRaw("abc")).toBeNull();
  });

  it("approves exactly the amount, then deposits it to the owner's perps balance", () => {
    const owner = "0x00000000000000000000000000000000000000aa";
    const { approve, deposit } = depositCalls(owner, 25_000_000n);
    expect(approve.to).toBe(LIGHTER_FUNDS.usdg);
    expect(decodeFunctionData({ abi: erc20Abi, data: approve.data }).args).toEqual([LIGHTER_FUNDS.contract, 25_000_000n]);
    expect(deposit.to).toBe(LIGHTER_FUNDS.contract);
    // Selector checked against the Lighter contract on Robinhood Chain.
    expect(deposit.data.slice(0, 10)).toBe("0x8a857083");
    expect(deposit.data).toContain(owner.slice(2));
  });

  it("builds withdraw arguments in the signer's order", () => {
    expect(withdrawArgs(56465, 1_500_000n, 7)).toEqual([56465, 3, 0, "1500000", 7]);
  });

  it("skips public pool accounts", () => {
    const body = { sub_accounts: [{ index: 9, account_type: 0, collateral: "5" }, { index: 281474976710654, account_type: 3, collateral: "1" }] };
    expect(parseOwnedAccounts(body)).toEqual([{ index: 9, collateral: 5 }]);
  });
});

describe("parseAccountFills", () => {
  it("reads the account's side from bid or ask, in unix seconds, oldest first, skipping others' trades", () => {
    const body = {
      code: 200,
      trades: [
        { size: "0.00026", price: "46000.0", bid_account_id: 5639, ask_account_id: 58288, timestamp: 1797338000500 },
        { size: "0.00024", price: "45606.1", bid_account_id: 58288, ask_account_id: 5639, timestamp: 1797337811373 },
        { size: "1", price: "1", bid_account_id: 1, ask_account_id: 2, timestamp: 1797337800000 },
      ],
    };
    expect(parseAccountFills(body, 58288)).toEqual([
      { ts: 1797337811, side: "buy", size: 0.00024, price: 45606.1 },
      { ts: 1797338000, side: "sell", size: 0.00026, price: 46000 },
    ]);
    expect(parseAccountFills(null, 58288)).toEqual([]);
  });
});
