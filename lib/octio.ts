/**
 * Octio premium pilot (docs/outreach-octio.md): GET https://www.octio.xyz/v1/robinhood/premium?symbol=SYM,
 * logged beside our hourly closes for 14 days. Log only: nothing here touches prices, decisions or trading.
 *
 * Pure and fetch-injected so it is unit tested; the tick wires the real fetch and the database
 * (lib/octio-record.ts). Nothing here ever throws: a failed reading is a row with ok false.
 */

export const OCTIO_URL = "https://www.octio.xyz/v1/robinhood/premium";

/** The 12 stock tokens Octio covers. Used to ask Octio; our own tokens are found by this symbol in the allowlist table, never by guessing. */
export const OCTIO_SYMBOLS = ["NVDA", "TSLA", "AAPL", "GOOGL", "MSFT", "AMZN", "META", "AMD", "COIN", "MSTR", "PLTR", "MU"] as const;

/** Short, so a slow Octio never holds the tick. */
export const OCTIO_TIMEOUT_MS = 4_000;

export type OctioReading = {
  symbol: string;
  httpStatus: number | null;
  ok: boolean;
  latencyMs: number;
  /** Octio's JSON answer, or null when there was none or it was not JSON. */
  raw: unknown;
  error: string | null;
};

type FetchLike = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/** One premium reading. The key is sent as a header only and never appears in the result or an error. */
export async function fetchPremium(apiKey: string, symbol: string, doFetch: FetchLike = fetch as unknown as FetchLike, now: () => number = Date.now): Promise<OctioReading> {
  const started = now();
  const elapsed = () => Math.max(0, now() - started);
  try {
    const response = await doFetch(`${OCTIO_URL}?symbol=${encodeURIComponent(symbol)}`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(OCTIO_TIMEOUT_MS),
    });
    const text = await response.text();
    let raw: unknown = null;
    try {
      raw = JSON.parse(text);
    } catch {
      // Not JSON: keep nothing but say so below.
    }
    const error = response.ok ? (raw === null ? "answer was not JSON" : null) : `HTTP ${response.status}`;
    return { symbol, httpStatus: response.status, ok: response.ok && raw !== null, latencyMs: elapsed(), raw, error };
  } catch (cause) {
    // fetch errors can echo the request; the key is in a header, never the URL, so the message is safe to keep short.
    const name = cause instanceof Error ? cause.name : "Error";
    return { symbol, httpStatus: null, ok: false, latencyMs: elapsed(), raw: null, error: name === "TimeoutError" || name === "AbortError" ? "timeout" : `request failed (${name})` };
  }
}

/** The symbols still to ask for in this hour: those with no stored reading yet (the two tick callers must not double the calls). */
export function symbolsToFetch<T extends string>(symbols: readonly T[], alreadyStored: ReadonlySet<string>): T[] {
  return symbols.filter((symbol) => !alreadyStored.has(symbol));
}
