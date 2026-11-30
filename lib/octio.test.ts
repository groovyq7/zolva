import { describe, expect, it } from "vitest";

import { fetchPremium, OCTIO_SYMBOLS, OCTIO_URL, symbolsToFetch } from "./octio";

type Reply = { ok: boolean; status: number; text(): Promise<string> };
const reply = (status: number, body: string): Reply => ({ ok: status >= 200 && status < 300, status, text: async () => body });

describe("fetchPremium", () => {
  it("asks for one symbol with the key in a header only, and keeps the JSON answer", async () => {
    let seen: { url: string; headers: Record<string, string> } | null = null;
    const reading = await fetchPremium("secret-key", "NVDA", async (url, init) => {
      seen = { url, headers: init.headers };
      return reply(200, '{"premium":0.4}');
    });
    expect(seen).toEqual({ url: `${OCTIO_URL}?symbol=NVDA`, headers: { Authorization: "Bearer secret-key", Accept: "application/json" } });
    expect(reading).toMatchObject({ symbol: "NVDA", httpStatus: 200, ok: true, raw: { premium: 0.4 }, error: null });
  });

  it("marks an HTTP error, a non JSON answer, a timeout and a network error as not ok, without throwing", async () => {
    expect(await fetchPremium("k", "TSLA", async () => reply(503, "down"))).toMatchObject({ httpStatus: 503, ok: false, error: "HTTP 503" });
    expect(await fetchPremium("k", "TSLA", async () => reply(200, "<html>"))).toMatchObject({ httpStatus: 200, ok: false, raw: null, error: "answer was not JSON" });
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" });
    expect(await fetchPremium("k", "TSLA", async () => Promise.reject(timeout))).toMatchObject({ httpStatus: null, ok: false, error: "timeout" });
    expect(await fetchPremium("k", "TSLA", async () => Promise.reject(new TypeError("fetch failed")))).toMatchObject({ ok: false, error: "request failed (TypeError)" });
  });

  it("never puts the key in the result, even on an error", async () => {
    const results = await Promise.all([
      fetchPremium("secret-key", "AAPL", async () => reply(401, "bad key secret-key")),
      fetchPremium("secret-key", "AAPL", async () => Promise.reject(new Error("failed for secret-key"))),
    ]);
    // The body of an HTTP error is not stored (it is not JSON here), and a thrown message is reduced to its type.
    for (const result of results) expect(JSON.stringify(result)).not.toContain("secret-key");
  });

  it("measures the time it took", async () => {
    const times = [1_000, 1_250];
    const reading = await fetchPremium("k", "MU", async () => reply(200, "{}"), () => times.shift() ?? 0);
    expect(reading.latencyMs).toBe(250);
  });
});

describe("symbolsToFetch", () => {
  it("skips the symbols already stored for the hour, so a second tick asks for nothing", () => {
    expect(symbolsToFetch(["NVDA", "TSLA", "AAPL"], new Set(["TSLA"]))).toEqual(["NVDA", "AAPL"]);
    expect(symbolsToFetch(OCTIO_SYMBOLS, new Set(OCTIO_SYMBOLS))).toEqual([]);
  });
  it("covers the 12 symbols of the pilot", () => {
    expect(OCTIO_SYMBOLS).toHaveLength(12);
    expect(new Set(OCTIO_SYMBOLS).size).toBe(12);
  });
});
