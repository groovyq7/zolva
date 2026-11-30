import type { NextRequest } from "next/server";

import { publicGet, publicOptions } from "@/lib/public-api/http";
import { TTL } from "@/lib/public-api/limits";
import { volTrendBody } from "@/lib/public-api/signals-data";

export const dynamic = "force-dynamic";

/**
 * GET /api/public/v1/signals/vol-trend: what the Vol Trend rule says now on the 6 Lighter perps of the
 * Vol Trend Portfolio 2x agent (lib/public-api/signals.ts). Free and read-only while in beta; cached
 * 5 minutes by publicGet, which also applies the per-IP limit.
 */
export async function GET(request: NextRequest) {
  return publicGet(request, TTL.signals, volTrendBody);
}

export const OPTIONS = publicOptions;
