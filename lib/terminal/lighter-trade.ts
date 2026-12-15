/**
 * Zolva Terminal v1: the pure part of manual trading on the user's own Lighter account. No network, no signing and
 * no storage here, so every rule is unit tested; lib/terminal/lighter-browser.ts does the I/O in the browser.
 *
 * Facts from lighter-go v1.0.12 (types/txtypes, web-wasm/main.go) and Lighter's API, checked 2026-12-15:
 * - Order types: limit 0, market 1, stop loss 2, stop loss limit 3, take profit 4, take profit limit 5.
 * - Time in force: immediate or cancel 0, good till time 1, post only 2.
 * - A market order is IOC with expiry 0 and its price is the worst price accepted (the slippage limit).
 *   A GTT or post-only limit order needs an expiry (ms); -1 asks the signer for 28 days.
 *   Stop loss and take profit (market) orders are IOC, need a trigger price and an expiry.
 * - Integers: base = size x 10^size_decimals, price and trigger = price x 10^price_decimals (uint32).
 * - tx_type: ChangePubKey 8 (also revoke, with an all-zero key), CreateOrder 14, CancelOrder 15, UpdateLeverage 20,
 *   CreateGroupedOrders 28.
 * - Grouped orders attach a stop loss and take profit to an entry: OTO (1) with one child, OTOCO (3) with both. The
 *   children wait until the entry fills, have base amount 0 and reduce only (they close what the entry opened), sit on
 *   the opposite side, and share one expiry; a parent with an expiry must have the children's.
 * - Key slots 0-3 and 157 are Lighter's own on RH; `apikeys?api_key_index=255` lists the slots in use.
 *   ChangePubKey replaces whatever key is in a slot, so Zolva only ever takes a free one.
 */
import { encodeFunctionData, erc20Abi, parseUnits } from "viem";

import type { LighterMarket } from "../live/lighter.ts";

export const TX = { changePubKey: 8, withdraw: 13, createOrder: 14, cancelOrder: 15, updateLeverage: 20, createGroupedOrders: 28 } as const;
export const GROUPING = { oto: 1, otoco: 3 } as const;
export const ORDER_TYPE = { limit: 0, market: 1, stopLoss: 2, takeProfit: 4 } as const;
export const TIF = { ioc: 0, gtt: 1, postOnly: 2 } as const;
/** Marks an order that needs an expiry; signing replaces it with one timestamp (ms) shared by the whole group. */
export const EXPIRY_28_DAYS = -1;
export const EXPIRY_MS = 28 * 24 * 3600 * 1000;
export const CROSS_MARGIN = 0;

/**
 * The largest order the terminal sends, in dollars of notional. A first-version guard against a typo (an extra zero),
 * not a risk limit: users trade their own money and can trade more on Lighter's own app.
 */
export const MAX_ORDER_USD = 2_000;
/** Market orders accept at most this far from the last price (1%). */
export const MARKET_SLIPPAGE_BPS = 100;
export const LEVERAGE_CHOICES = [1, 2, 3, 5, 10] as const;

/** Zolva's key slots: high ones first, where other apps and bots rarely sit; never Lighter's 0-3 or 157. */
export const KEY_SLOTS: number[] = [...range(200, 254), ...range(158, 199), ...range(4, 156)];

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
}

/** The first slot no key uses, from `apikeys?account_index=…&api_key_index=255`; null when every slot is taken. */
export function freeKeySlot(body: unknown): number | null {
  const keys = (body as { api_keys?: { api_key_index?: unknown }[] } | null)?.api_keys;
  if (!Array.isArray(keys)) return null;
  const used = new Set(keys.map((key) => Number(key.api_key_index)));
  return KEY_SLOTS.find((slot) => !used.has(slot)) ?? null;
}

export type LighterSubAccount = { index: number; collateral: number };

/** The Lighter accounts an L1 address owns, from `accountsByL1Address?l1_address=…` (main account first). */
export function parseOwnedAccounts(body: unknown): LighterSubAccount[] {
  const raw = (body as { sub_accounts?: { index?: unknown; collateral?: unknown }[] } | null)?.sub_accounts;
  if (!Array.isArray(raw)) return [];
  return raw
    // account_type 0 is a trading account (main or sub-account); others (public pools) are skipped.
    .filter((account) => Number((account as { account_type?: unknown }).account_type ?? 0) === 0)
    .map((account) => ({ index: Number(account.index), collateral: Number(account.collateral) }))
    .filter((account) => Number.isInteger(account.index) && account.index >= 0);
}

export type OpenOrder = {
  orderIndex: string;
  marketId: number;
  side: "buy" | "sell";
  kind: "Limit" | "Market" | "Stop loss" | "Take profit" | "Stop loss limit" | "Take profit limit" | "Other";
  price: number;
  triggerPrice: number;
  remainingBase: number;
  reduceOnly: boolean;
};

const KIND: Record<number, OpenOrder["kind"]> = { 0: "Limit", 1: "Market", 2: "Stop loss", 3: "Stop loss limit", 4: "Take profit", 5: "Take profit limit" };

/** Open orders from `accountActiveOrders` (needs the auth token); the order index stays a string (it can pass 2^53). */
/** One fill of the user's own account (Lighter /api/v1/trades, public by account index). */
export type OwnFill = { ts: number; side: "buy" | "sell"; size: number; price: number };

/** The account's fills from /api/v1/trades: bid side is a buy, ask side a sell; ts in unix seconds. */
export function parseAccountFills(body: unknown, accountIndex: number): OwnFill[] {
  const raw = (body as { trades?: Record<string, unknown>[] } | null)?.trades;
  if (!Array.isArray(raw)) return [];
  const fills: OwnFill[] = [];
  for (const trade of raw) {
    const side = Number(trade.bid_account_id) === accountIndex ? "buy" : Number(trade.ask_account_id) === accountIndex ? "sell" : null;
    const ts = Math.floor(Number(trade.timestamp) / 1000);
    const size = Number(trade.size);
    const price = Number(trade.price);
    if (!side || !Number.isFinite(ts) || !(size > 0) || !(price > 0)) continue;
    fills.push({ ts, side, size, price });
  }
  return fills.sort((a, b) => a.ts - b.ts);
}

export function parseOpenOrders(body: unknown): OpenOrder[] {
  const raw = (body as { orders?: Record<string, unknown>[] } | null)?.orders;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((order): OpenOrder => {
      const type = Number(order.type);
      return {
        orderIndex: String(order.order_index ?? ""),
        marketId: Number(order.market_index),
        side: order.is_ask === true || Number(order.is_ask) === 1 ? "sell" : "buy",
        kind: typeof order.type === "string" ? kindFromName(order.type) : (KIND[type] ?? "Other"),
        price: Number(order.price),
        triggerPrice: Number(order.trigger_price ?? 0),
        remainingBase: Number(order.remaining_base_amount),
        reduceOnly: order.reduce_only === true || Number(order.reduce_only) === 1,
      };
    })
    .filter((order) => /^\d+$/.test(order.orderIndex) && Number.isFinite(order.marketId));
}

function kindFromName(name: string): OpenOrder["kind"] {
  const normalized = name.toLowerCase().replace(/[-_]/g, " ");
  if (normalized === "limit") return "Limit";
  if (normalized === "market") return "Market";
  if (normalized === "stop loss") return "Stop loss";
  if (normalized === "take profit") return "Take profit";
  if (normalized === "stop loss limit") return "Stop loss limit";
  if (normalized === "take profit limit") return "Take profit limit";
  return "Other";
}

/** Everything the order form asks for, in the user's units (dollars and prices as typed). */
export type OrderTicket = {
  side: "buy" | "sell";
  type: "market" | "limit";
  /** Order size in dollars of notional. */
  sizeUsd: number;
  /** Limit price; ignored for market orders. */
  limitPrice?: number;
  postOnly?: boolean;
  /** Only shrink or close a position. */
  reduceOnly: boolean;
  /** Optional protective orders for the position this order opens, as prices. */
  stopLoss?: number;
  takeProfit?: number;
};

/** One order to sign with `_signCreateOrder`: all integers already scaled for the market. */
export type SignableOrder = {
  marketId: number;
  baseAmount: number;
  price: number;
  isAsk: 0 | 1;
  orderType: number;
  timeInForce: number;
  reduceOnly: 0 | 1;
  triggerPrice: number;
  /** 0 for IOC orders, EXPIRY_28_DAYS for resting and trigger orders. */
  expiry: number;
  label: string;
};

export type OrderPlanResult =
  | {
      ok: true;
      /** The entry first; any further orders are its stop loss and take profit (children of one grouped tx). */
      orders: SignableOrder[];
      base: number;
      notionalUsd: number;
      summary: string;
    }
  | { ok: false; reason: string };

const priceInt = (price: number, decimals: number, round: "up" | "down") => {
  const scaled = price * 10 ** decimals;
  return round === "up" ? Math.ceil(scaled - 1e-9) : Math.floor(scaled + 1e-9);
};

/**
 * Turns a ticket into the orders to sign: the entry, then a stop loss and take profit as children that wait for it
 * to fill (base 0, reduce only, the opposite side). Refuses anything Lighter would refuse (minimums, price field) and anything above MAX_ORDER_USD, and
 * checks that protective prices sit on the right side of the entry (a stop below a long's entry, above a short's).
 */
export function planTicket(ticket: OrderTicket, market: LighterMarket, lastPrice = market.lastPrice): OrderPlanResult {
  if (market.status !== "active") return { ok: false, reason: `${market.symbol} is ${market.status} on Lighter.` };
  if (!(lastPrice > 0)) return { ok: false, reason: "No price from Lighter yet." };
  if (!(ticket.sizeUsd > 0)) return { ok: false, reason: "Enter a size above zero." };
  if (ticket.sizeUsd > MAX_ORDER_USD) return { ok: false, reason: `The terminal sends orders up to $${MAX_ORDER_USD.toLocaleString("en-US")} for now.` };

  const limit = ticket.type === "limit";
  if (limit && !(ticket.limitPrice && ticket.limitPrice > 0)) return { ok: false, reason: "Enter a limit price." };
  const entry = limit ? ticket.limitPrice! : lastPrice;

  const sizeScale = 10 ** market.sizeDecimals;
  const baseAmount = Math.floor((ticket.sizeUsd / entry) * sizeScale + 1e-9);
  const base = baseAmount / sizeScale;
  const notionalUsd = base * entry;
  if (baseAmount <= 0 || base < market.minBase || notionalUsd < market.minQuote) {
    return { ok: false, reason: `Below Lighter's minimum order on ${market.symbol} (${market.minBase} and $${market.minQuote}).` };
  }

  const isAsk: 0 | 1 = ticket.side === "sell" ? 1 : 0;
  const slip = MARKET_SLIPPAGE_BPS / 10000;
  const mainPrice = limit
    ? priceInt(entry, market.priceDecimals, ticket.side === "buy" ? "down" : "up")
    : priceInt(ticket.side === "buy" ? lastPrice * (1 + slip) : lastPrice * (1 - slip), market.priceDecimals, ticket.side === "buy" ? "up" : "down");
  if (mainPrice <= 0 || mainPrice > 0xffffffff) return { ok: false, reason: "That price does not fit Lighter's price field." };

  const orders: SignableOrder[] = [
    {
      marketId: market.marketId,
      baseAmount,
      price: mainPrice,
      isAsk,
      orderType: limit ? ORDER_TYPE.limit : ORDER_TYPE.market,
      timeInForce: limit ? (ticket.postOnly ? TIF.postOnly : TIF.gtt) : TIF.ioc,
      reduceOnly: ticket.reduceOnly ? 1 : 0,
      triggerPrice: 0,
      expiry: limit ? EXPIRY_28_DAYS : 0,
      label: `${limit ? "Limit" : "Market"} ${ticket.side}`,
    },
  ];

  // Protective orders close the position this order opens: the opposite side, reduce only, same size.
  const long = ticket.side === "buy";
  const protect = (kind: "stopLoss" | "takeProfit", trigger: number): string | null => {
    const below = kind === "stopLoss" ? long : !long;
    if (below ? trigger >= entry : trigger <= entry) {
      return `${kind === "stopLoss" ? "Stop loss" : "Take profit"} must be ${below ? "below" : "above"} the entry price for a ${long ? "long" : "short"}.`;
    }
    const triggerInt = priceInt(trigger, market.priceDecimals, below ? "down" : "up");
    // The fill limit once triggered: the slippage limit past the trigger, in the closing direction.
    const worst = long ? trigger * (1 - slip) : trigger * (1 + slip);
    const worstInt = priceInt(worst, market.priceDecimals, long ? "down" : "up");
    if (triggerInt <= 0 || worstInt <= 0 || triggerInt > 0xffffffff || worstInt > 0xffffffff) return "That trigger price does not fit Lighter's price field.";
    orders.push({
      marketId: market.marketId,
      baseAmount: 0,
      price: worstInt,
      isAsk: long ? 1 : 0,
      orderType: kind === "stopLoss" ? ORDER_TYPE.stopLoss : ORDER_TYPE.takeProfit,
      timeInForce: TIF.ioc,
      reduceOnly: 1,
      triggerPrice: triggerInt,
      expiry: EXPIRY_28_DAYS,
      label: kind === "stopLoss" ? "Stop loss" : "Take profit",
    });
    return null;
  };
  if (ticket.reduceOnly && (ticket.stopLoss || ticket.takeProfit)) return { ok: false, reason: "A reduce-only order closes a position; it takes no stop loss or take profit." };
  for (const [kind, value] of [
    ["stopLoss", ticket.stopLoss],
    ["takeProfit", ticket.takeProfit],
  ] as const) {
    if (value === undefined) continue;
    if (!(value > 0)) return { ok: false, reason: "Protective prices must be above zero." };
    const problem = protect(kind, value);
    if (problem) return { ok: false, reason: problem };
  }

  const decimals = market.priceDecimals;
  const extras = orders.slice(1).map((order) => `${order.label.toLowerCase()} at $${(order.triggerPrice / 10 ** decimals).toFixed(decimals)}`);
  const summary = `${long ? "Buy (long)" : "Sell (short)"} ${base} ${market.symbol.replace(/-PERP$/, "")} ≈ $${notionalUsd.toFixed(2)} ${
    limit ? `at limit $${(mainPrice / 10 ** decimals).toFixed(decimals)}${ticket.postOnly ? ", post only" : ""}` : `at market (worst $${(mainPrice / 10 ** decimals).toFixed(decimals)})`
  }${ticket.reduceOnly ? ", reduce only" : ""}${extras.length ? `, with ${extras.join(" and ")}` : ""}.`;
  return { ok: true, orders, base, notionalUsd, summary };
}

/**
 * Closing a whole position at market: the opposite side, reduce only, its full size. `size` is signed (long > 0).
 */
export function planClose(size: number, market: LighterMarket, lastPrice = market.lastPrice): OrderPlanResult {
  if (!size) return { ok: false, reason: "No position to close." };
  if (!(lastPrice > 0)) return { ok: false, reason: "No price from Lighter yet." };
  const sell = size > 0;
  const baseAmount = Math.round(Math.abs(size) * 10 ** market.sizeDecimals);
  const slip = MARKET_SLIPPAGE_BPS / 10000;
  const price = priceInt(sell ? lastPrice * (1 - slip) : lastPrice * (1 + slip), market.priceDecimals, sell ? "down" : "up");
  return {
    ok: true,
    base: Math.abs(size),
    notionalUsd: Math.abs(size) * lastPrice,
    orders: [{ marketId: market.marketId, baseAmount, price, isAsk: sell ? 1 : 0, orderType: ORDER_TYPE.market, timeInForce: TIF.ioc, reduceOnly: 1, triggerPrice: 0, expiry: 0, label: "Close at market" }],
    summary: `Close the ${sell ? "long" : "short"} of ${Math.abs(size)} ${market.symbol.replace(/-PERP$/, "")} at market (≈ $${(Math.abs(size) * lastPrice).toFixed(2)}).`,
  };
}

/** Lighter's error text for a refused transaction, readable for the user. */
export function sendError(body: unknown): string | null {
  const code = Number((body as { code?: unknown } | null)?.code);
  if (code === 200) return null;
  const message = String((body as { message?: unknown } | null)?.message ?? "no answer");
  if (/restricted jurisdiction/i.test(message)) return "Lighter does not accept orders from your location.";
  return `Lighter refused it: ${message}`;
}

/** Resolves EXPIRY_28_DAYS to one timestamp, so a grouped entry and its children carry the same expiry. */
export const expiryAt = (order: SignableOrder, nowMs: number) => (order.expiry === EXPIRY_28_DAYS ? Math.floor(nowMs) + EXPIRY_MS : order.expiry);

/** The 10 per-order arguments of the signer, in its order (strings where lighter-go parses with Atoi). */
export function orderFields(order: SignableOrder, clientOrderIndex: number, nowMs: number): (string | number)[] {
  return [
    order.marketId,
    clientOrderIndex,
    String(order.baseAmount),
    String(order.price),
    order.isAsk,
    order.orderType,
    order.timeInForce,
    order.reduceOnly,
    String(order.triggerPrice),
    expiryAt(order, nowMs),
  ];
}

/**
 * Arguments for one signing call: `_signCreateOrder(account, ...fields, nonce)` for a lone order, or
 * `_signCreateGroupedOrders(account, grouping, count, ...fields per order, nonce)` with children. Client order
 * indexes count up from `firstClientIndex` (each must be unique on the account; milliseconds are).
 */
export function signingCall(
  accountIndex: number,
  orders: SignableOrder[],
  nonce: number,
  firstClientIndex: number,
  nowMs: number,
): { fn: "_signCreateOrder" | "_signCreateGroupedOrders"; txType: number; args: (string | number)[] } {
  if (orders.length === 1) {
    return { fn: "_signCreateOrder", txType: TX.createOrder, args: [accountIndex, ...orderFields(orders[0], firstClientIndex, nowMs), nonce] };
  }
  if (orders.length > 3) throw new Error("at most an entry, a stop loss and a take profit");
  const grouping = orders.length === 2 ? GROUPING.oto : GROUPING.otoco;
  return {
    fn: "_signCreateGroupedOrders",
    txType: TX.createGroupedOrders,
    args: [accountIndex, grouping, orders.length, ...orders.flatMap((order, index) => orderFields(order, firstClientIndex + index, nowMs)), nonce],
  };
}

/**
 * Moving USDG between the user's wallet on Robinhood Chain and their Lighter account. Checked on chain 2026-12-15:
 * the Lighter contract's implementation has deposit(address,uint16,uint8,uint256) (selector 0x8a857083), and
 * /api/v1/assetDetails lists USDG as asset 3 with 6 decimals at this token address. The first deposit to an address
 * creates its Lighter account. Withdrawals are signed with the API key and only go back to the owner's own wallet.
 */
export const LIGHTER_FUNDS = {
  contract: "0x94bAB9693Ba2f6358507eFfcbd372b0660AFfF9d",
  usdg: "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168",
  usdgAssetIndex: 3,
  /** Route 0 = the perps balance (1 would be spot). */
  perpsRoute: 0,
  decimals: 6,
  /** Lighter's minimum per deposit and per withdrawal. */
  minUsd: 1,
} as const;

const depositAbi = [
  {
    type: "function",
    name: "deposit",
    stateMutability: "payable",
    inputs: [
      { name: "_to", type: "address" },
      { name: "_assetIndex", type: "uint16" },
      { name: "_routeType", type: "uint8" },
      { name: "_amount", type: "uint256" },
    ],
    outputs: [],
  },
] as const;

/** A USDG amount typed by the user, in raw units; null when it is not a positive number with at most 6 decimals. */
export function usdgRaw(text: string): bigint | null {
  const clean = text.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(clean)) return null;
  const raw = parseUnits(clean, LIGHTER_FUNDS.decimals);
  return raw > 0n ? raw : null;
}

/** The two wallet transactions of a deposit: approve exactly this amount, then deposit it to `owner`'s perps balance. */
export function depositCalls(owner: string, raw: bigint): { approve: { to: string; data: `0x${string}` }; deposit: { to: string; data: `0x${string}` } } {
  return {
    approve: { to: LIGHTER_FUNDS.usdg, data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [LIGHTER_FUNDS.contract, raw] }) },
    deposit: {
      to: LIGHTER_FUNDS.contract,
      data: encodeFunctionData({ abi: depositAbi, functionName: "deposit", args: [owner as `0x${string}`, LIGHTER_FUNDS.usdgAssetIndex, LIGHTER_FUNDS.perpsRoute, raw] }),
    },
  };
}

/** Arguments for the signer's _signWithdraw(account, asset, route, "amount", nonce), checked against the real signer. */
export function withdrawArgs(account: number, raw: bigint, nonce: number): [number, number, number, string, number] {
  return [account, LIGHTER_FUNDS.usdgAssetIndex, LIGHTER_FUNDS.perpsRoute, raw.toString(), nonce];
}
