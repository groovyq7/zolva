import type { NextRequest } from "next/server";

import { marketViewBody, TTL } from "@/lib/public-api/data";
import { publicGet, publicOptions } from "@/lib/public-api/http";
import { viewQuery } from "@/lib/public-api/market-view";

export const dynamic = "force-dynamic";

/**
 * GET /api/public/v1/markets/{symbolOrAddress}/view: one market and what the active published paper agents trading
 * it do, with each one's newest decision and reason (the MCP tool get_market_view). A token address (0x...) names a
 * spot market exactly; a symbol works too. Cached 60 seconds, like the market itself.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ symbol: string }> }) {
  const { symbol } = await params;
  return publicGet(request, TTL.markets, () => marketViewBody(viewQuery(decodeURIComponent(symbol))));
}

export const OPTIONS = publicOptions;
