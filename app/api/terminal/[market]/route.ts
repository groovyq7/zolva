import { NextResponse } from "next/server";

import { terminalMarketOf } from "@/lib/terminal/markets";
import { panelHourKey, secondsToNextPanel } from "@/lib/terminal/panel";
import { getTerminalPanel } from "@/lib/terminal/panel-data";

export const dynamic = "force-dynamic";

/** The Worker's default cache; undefined outside the Workers runtime (next dev). */
function edgeCache(): Cache | undefined {
  return (globalThis as { caches?: { default?: Cache } }).caches?.default;
}

/**
 * GET /api/terminal/<market>: the "Zolva says" panel of one terminal market (lib/terminal/panel.ts), for the page to
 * refresh itself after the hourly tick. Cached at the edge per market and hour bucket; a miss reads the hour's shared
 * snapshot (lib/terminal/panel-data.ts), so the database is read at most once per hour for all markets per data
 * center. Prices are not here: the browser reads them from Lighter.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/terminal/[market]">) {
  const market = terminalMarketOf((await params).market);
  if (!market) return NextResponse.json({ error: { code: "not_found", message: "The terminal lists BTC, ETH, SOL, XRP, NEAR and ZEC perps." } }, { status: 404 });

  const now = Math.floor(Date.now() / 1000);
  const maxAge = secondsToNextPanel(now);
  const cacheControl = `public, max-age=${maxAge}, s-maxage=${maxAge}`;
  // The hour bucket is part of the key, so a new hour never serves the last hour's panel.
  const cacheKey = new Request(`${new URL(request.url).origin}/api/terminal/${market.symbol}?h=${panelHourKey(now)}`);
  const cache = edgeCache();
  const hit = await cache?.match(cacheKey);
  if (hit) {
    const response = new Response(hit.body, hit);
    response.headers.set("Cache-Control", cacheControl);
    return response;
  }

  try {
    const panel = await getTerminalPanel(market.symbol);
    if (!panel) return NextResponse.json({ error: { code: "not_found", message: "Unknown market." } }, { status: 404 });
    const response = NextResponse.json(panel, { headers: { "Cache-Control": cacheControl } });
    await cache?.put(cacheKey, response.clone());
    return response;
  } catch (cause) {
    console.error("terminal panel", market.symbol, cause);
    return NextResponse.json({ error: { code: "internal_error", message: "Something went wrong on our side. Please try again later." } }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
