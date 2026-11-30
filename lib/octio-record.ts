import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";
import { fetchPremium, OCTIO_SYMBOLS, symbolsToFetch } from "@/lib/octio";

export type OctioRecordResult = { skipped: string } | { asked: number; stored: number; failed: number };

/**
 * Octio pilot: takes one premium reading per covered stock token for the hour the tick just stored, and
 * keeps it in octio_premium. Run in the background after the closes are stored; it never throws and never
 * touches prices or agents. Off without OCTIO_API_KEY (the pilot ends by deleting that secret).
 *
 * Our token for each symbol comes from the tokens table (the address allowlist); a symbol that is missing
 * or listed twice is skipped rather than guessed. Readings already stored for this hour are not asked
 * again, so the two tick callers (Cloudflare cron and the pg_cron backup) do not double the calls.
 */
export async function recordOctioPremiums(db: SupabaseClient, hourIso: string): Promise<OctioRecordResult> {
  const apiKey = env.octioApiKey;
  if (!apiKey) return { skipped: "no OCTIO_API_KEY" };

  const { data: tokens, error } = await db.from("tokens").select("address, symbol").eq("enabled", true).neq("venue", "lighter").in("symbol", [...OCTIO_SYMBOLS]);
  if (error) return { skipped: `loading tokens failed: ${error.message}` };
  const bySymbol = new Map<string, string[]>();
  for (const token of tokens ?? []) bySymbol.set(token.symbol, [...(bySymbol.get(token.symbol) ?? []), token.address]);
  const unique = new Map([...bySymbol].filter(([, addresses]) => addresses.length === 1).map(([symbol, addresses]) => [symbol, addresses[0]]));

  const { data: stored, error: storedError } = await db.from("octio_premium").select("token_address").eq("hour", hourIso);
  if (storedError) return { skipped: `loading stored readings failed: ${storedError.message}` };
  const storedAddresses = new Set((stored ?? []).map((row) => row.token_address as string));
  const alreadyStored = new Set([...unique].filter(([, address]) => storedAddresses.has(address)).map(([symbol]) => symbol));

  const todo = symbolsToFetch(OCTIO_SYMBOLS.filter((symbol) => unique.has(symbol)), alreadyStored);
  if (!todo.length) return { asked: 0, stored: 0, failed: 0 };
  const readings = await Promise.all(todo.map((symbol) => fetchPremium(apiKey, symbol)));
  const rows = readings.map((reading) => ({
    hour: hourIso,
    token_address: unique.get(reading.symbol) as string,
    symbol: reading.symbol,
    http_status: reading.httpStatus,
    ok: reading.ok,
    latency_ms: reading.latencyMs,
    raw: reading.raw,
    error: reading.error,
  }));
  const { error: insertError } = await db.from("octio_premium").upsert(rows, { onConflict: "hour,token_address", ignoreDuplicates: true });
  if (insertError) return { skipped: `storing readings failed: ${insertError.message}` };
  return { asked: rows.length, stored: rows.length, failed: readings.filter((reading) => !reading.ok).length };
}
