/**
 * Chart data for Zolva Terminal: Lighter candles (fetched in the browser, never through Zolva's Worker or database)
 * and agent trade markers placed on the bar where the fill happened. Pure, so it is unit tested.
 */
import type { TradeSide, TradeView } from "./panel.ts";

export const LIGHTER_API = "https://api.rh.lighter.xyz/api/v1";

export type Timeframe = "15m" | "1h" | "4h" | "1d";

export const TIMEFRAMES: readonly { id: Timeframe; seconds: number; bars: number }[] = [
  { id: "15m", seconds: 900, bars: 480 },
  { id: "1h", seconds: 3600, bars: 480 },
  { id: "4h", seconds: 14_400, bars: 360 },
  { id: "1d", seconds: 86_400, bars: 365 },
];

export const timeframeOf = (id: string): (typeof TIMEFRAMES)[number] => TIMEFRAMES.find((entry) => entry.id === id) ?? TIMEFRAMES[1];

/** Lighter's candles URL for the newest `bars` bars of a timeframe up to `nowMs`. 480 is the most one call returns. */
export function candlesUrl(marketId: number, timeframe: Timeframe, nowMs: number): string {
  const { seconds, bars } = timeframeOf(timeframe);
  const start = nowMs - (bars - 1) * seconds * 1000;
  return `${LIGHTER_API}/candles?market_id=${marketId}&resolution=${timeframe}&start_timestamp=${start}&end_timestamp=${nowMs}&count_back=${bars}`;
}

/** A bar for the chart: time in unix seconds (UTC). */
export type Bar = { time: number; open: number; high: number; low: number; close: number };

type ApiCandle = { t: number; o: number; h: number; l: number; c: number };

/** Lighter's candle body to sorted, de-duplicated bars; drops anything without a positive price. */
export function toBars(body: unknown): Bar[] {
  const rows = ((body as { c?: ApiCandle[] } | null)?.c ?? []) as ApiCandle[];
  const byTime = new Map<number, Bar>();
  for (const row of rows) {
    const values = [row.o, row.h, row.l, row.c].map(Number);
    if (!values.every((value) => Number.isFinite(value) && value > 0)) continue;
    const time = Math.floor(Number(row.t) / 1000);
    if (!Number.isFinite(time)) continue;
    byTime.set(time, { time, open: values[0], high: values[1], low: values[2], close: values[3] });
  }
  return [...byTime.values()].sort((a, b) => a.time - b.time);
}

/** Folds a live price into the newest bar (or opens the next bar once its time has come). */
export function withLivePrice(bars: Bar[], price: number, nowSeconds: number, barSeconds: number): Bar[] {
  if (!bars.length || !(price > 0)) return bars;
  const last = bars[bars.length - 1];
  const start = Math.floor(nowSeconds / barSeconds) * barSeconds;
  if (start > last.time) return [...bars, { time: start, open: last.close, high: Math.max(last.close, price), low: Math.min(last.close, price), close: price }];
  if (start < last.time) return bars;
  return [...bars.slice(0, -1), { ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price }];
}

/**
 * Where a trade's fill sits in time. trades.ts is the start of the candle hour whose close was the fill price
 * (supabase/migrations/20261015000000_init.sql), so the fill happened at the end of that hour.
 */
export const fillSecond = (tradeTs: number) => tradeTs + 3600 - 1;

const LABEL: Record<TradeSide, { word: string; letter: string }> = {
  buy: { word: "long", letter: "L" },
  sell: { word: "close", letter: "X" },
  short: { word: "short", letter: "S" },
  cover: { word: "cover", letter: "C" },
};

export const sideWord = (side: TradeSide) => LABEL[side].word;

/** One marker per bar and side, with every trade behind it (for the hover card). */
export type ChartMarker = {
  time: number;
  side: TradeSide;
  /** Long and cover are drawn under the bar, short and close above it. */
  position: "aboveBar" | "belowBar";
  text: string;
  trades: TradeView[];
};

/**
 * Markers for bars of `barSeconds`: each trade goes on the bar that holds its fill. Trades on the same bar with the
 * same side are merged ("S2"). Markers outside [firstBar, lastBar] are dropped: lightweight-charts needs every marker
 * on a bar. Sorted by time, as the library requires.
 */
export function markersFor(trades: TradeView[], barSeconds: number, firstBar: number, lastBar: number): ChartMarker[] {
  const groups = new Map<string, ChartMarker>();
  for (const trade of trades) {
    const time = Math.floor(fillSecond(trade.ts) / barSeconds) * barSeconds;
    if (time < firstBar || time > lastBar) continue;
    const key = `${time}|${trade.side}`;
    const group = groups.get(key);
    if (group) group.trades.push(trade);
    else groups.set(key, { time, side: trade.side, position: trade.side === "buy" || trade.side === "cover" ? "belowBar" : "aboveBar", text: "", trades: [trade] });
  }
  const markers = [...groups.values()];
  for (const marker of markers) {
    marker.trades.sort((a, b) => a.agentName.localeCompare(b.agentName));
    marker.text = LABEL[marker.side].letter + (marker.trades.length > 1 ? String(marker.trades.length) : "");
  }
  return markers.sort((a, b) => a.time - b.time || a.side.localeCompare(b.side));
}

/** The user's own fills on this market, grouped per bar and side: drawn as arrows, apart from the agents' circles. */
export type OwnMarker = {
  time: number;
  side: "buy" | "sell";
  position: "aboveBar" | "belowBar";
  size: number;
  /** Size-weighted average fill price on this bar. */
  price: number;
  count: number;
  /** The first fill on this bar, unix seconds. */
  ts: number;
};

/** Groups the user's fills (unix seconds, from Lighter) into one marker per bar and side within the bars shown. */
export function ownMarkersFor(
  fills: { ts: number; side: "buy" | "sell"; size: number; price: number }[],
  barSeconds: number,
  firstBar: number,
  lastBar: number,
): OwnMarker[] {
  const groups = new Map<string, OwnMarker & { notional: number }>();
  for (const fill of fills) {
    const time = Math.floor(fill.ts / barSeconds) * barSeconds;
    if (time < firstBar || time > lastBar) continue;
    const key = `${time}|${fill.side}`;
    const group = groups.get(key);
    if (group) {
      group.size += fill.size;
      group.notional += fill.size * fill.price;
      group.count += 1;
      group.ts = Math.min(group.ts, fill.ts);
    } else {
      groups.set(key, {
        time,
        side: fill.side,
        position: fill.side === "buy" ? "belowBar" : "aboveBar",
        size: fill.size,
        notional: fill.size * fill.price,
        price: fill.price,
        count: 1,
        ts: fill.ts,
      });
    }
  }
  return [...groups.values()]
    .map(({ notional, ...marker }) => ({ ...marker, size: Number(marker.size.toFixed(8)), price: notional / marker.size }))
    .sort((a, b) => a.time - b.time || a.side.localeCompare(b.side));
}

/** Price with the market's own decimals and thousands separators. */
export function formatPrice(value: number | null | undefined, decimals: number): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "–";
  return value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
