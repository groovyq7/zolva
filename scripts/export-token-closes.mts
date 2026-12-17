/**
 * Exports one stock token's stored hourly closes as CSV, and reports missing hours. Read-only.
 * First use: the Stockpit token-vs-perp comparison (docs/outreach-stockpit.md), NVDA token vs the NVDA perp on Lighter.
 *
 *   node scripts/export-token-closes.mts <token address> <first hour ISO> <last hour ISO> <out.csv>
 *   node scripts/export-token-closes.mts 0xd0601ce157db5bdc3162bbac2a2c8af5320d9eec 2026-11-16T00:00Z 2026-12-15T23:00Z data/stockpit/nvda-token-hourly.csv
 *
 * The token is picked by address only (never by symbol: same-name clones exist); the address must be in
 * data/stock-tokens.json. Columns:
 *   hour_start_utc  start of the hour, ISO 8601 UTC (same convention as candles.ts and Lighter candle timestamps)
 *   close_usd       the token price in USDG at the end of that hour
 *   source          onchain: pool state read at the last block before the hour ended (lib/prices/ingest.ts)
 *                   ohlcv / snapshot: GeckoTerminal backfill or repair, used when the hourly read was missed
 *   block_number    the Robinhood Chain block an onchain close was read at (candle_blocks), empty otherwise
 *
 * Reads .dev.vars (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY); never prints them. Two REST reads of at most ~750 rows
 * each, with plain fetch (no client package, so it runs with bare Node 24).
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const HOUR_MS = 3_600_000;

function readDevVars(): Record<string, string> {
  const text = readFileSync(new URL("../.dev.vars", import.meta.url), "utf8");
  return Object.fromEntries(
    text
      .split(/\r?\n/)
      .filter((line) => /^[A-Z_]+=/.test(line))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1).trim()]),
  );
}

function parseHour(value: string | undefined, label: string): number {
  const ms = value ? Date.parse(value) : NaN;
  if (!Number.isFinite(ms) || ms % HOUR_MS !== 0) throw new Error(`${label} must be a whole UTC hour, e.g. 2026-11-16T00:00Z`);
  return ms;
}

async function main() {
  const [addressArg, fromArg, toArg, outPath] = process.argv.slice(2);
  const address = addressArg?.toLowerCase();
  if (!address || !/^0x[0-9a-f]{40}$/.test(address) || !outPath) {
    throw new Error("Usage: node scripts/export-token-closes.mts <token address> <first hour> <last hour> <out.csv>");
  }
  const fromMs = parseHour(fromArg, "first hour");
  const toMs = parseHour(toArg, "last hour");
  if (toMs < fromMs) throw new Error("last hour is before first hour");

  const allowlist = JSON.parse(readFileSync(new URL("../data/stock-tokens.json", import.meta.url), "utf8")) as { tokens?: { address: string; symbol: string }[] };
  const listed = (allowlist.tokens ?? (allowlist as unknown as { address: string; symbol: string }[])).find((token) => token.address.toLowerCase() === address);
  if (!listed) throw new Error(`${address} is not in data/stock-tokens.json`);

  const vars = readDevVars();
  const fromIso = new Date(fromMs).toISOString();
  const toIso = new Date(toMs).toISOString();
  // PostgREST read with the service role; filters are fixed strings and validated hours, nothing user-typed.
  const select = async <T,>(table: string, query: string): Promise<T[]> => {
    const response = await fetch(`${vars.SUPABASE_URL}/rest/v1/${table}?${query}`, {
      headers: { apikey: vars.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${vars.SUPABASE_SERVICE_ROLE_KEY}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) throw new Error(`${table}: HTTP ${response.status} ${await response.text()}`);
    return (await response.json()) as T[];
  };
  const range = `ts=gte.${fromIso}&ts=lte.${toIso}`;
  const [candles, blocks] = await Promise.all([
    select<{ ts: string; close: string | number; source: string }>("candles", `select=ts,close,source&token_address=eq.${address}&${range}&order=ts&limit=5000`),
    select<{ ts: string; block_number: number }>("candle_blocks", `select=ts,block_number&${range}&limit=5000`),
  ]);

  const blockAt = new Map(blocks.map((row) => [Date.parse(row.ts), row.block_number]));
  const closeAt = new Map(candles.map((row) => [Date.parse(row.ts), row]));

  const lines = ["hour_start_utc,close_usd,source,block_number"];
  const missing: string[] = [];
  const sourceCounts = new Map<string, number>();
  for (let hour = fromMs; hour <= toMs; hour += HOUR_MS) {
    const label = new Date(hour).toISOString().replace(".000Z", "Z");
    const row = closeAt.get(hour);
    if (!row) {
      missing.push(label);
      continue;
    }
    sourceCounts.set(row.source, (sourceCounts.get(row.source) ?? 0) + 1);
    const block = row.source === "onchain" ? (blockAt.get(hour) ?? "") : "";
    lines.push(`${label},${Number(row.close)},${row.source},${block}`);
  }

  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, `${lines.join("\n")}\n`);

  const expected = (toMs - fromMs) / HOUR_MS + 1;
  console.log(`${listed.symbol} ${address}: ${lines.length - 1} of ${expected} hours written to ${outPath}`);
  console.log(`  sources: ${[...sourceCounts].map(([source, count]) => `${source} ${count}`).join(", ") || "none"}`);
  console.log(`  missing hours: ${missing.length}${missing.length ? `\n    ${missing.join("\n    ")}` : ""}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
