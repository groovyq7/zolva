import type { NextRequest } from "next/server";

import { compactAgentBody } from "@/lib/public-api/compact";
import { agentBody, TTL } from "@/lib/public-api/data";
import { cachedBody, publicGet, publicOptions } from "@/lib/public-api/http";

export const dynamic = "force-dynamic";

/**
 * GET /api/public/v1/agents/{id}/compact: the same agent as /agents/{id}, cut short for clients that read only
 * the start of an answer (lib/public-api/compact.ts). It starts from the cached full body, so it adds no load.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return publicGet(request, TTL.agents, async () => {
    const body = await cachedBody(`agents/${id.toLowerCase()}`, TTL.agents, () => agentBody(id));
    return body ? compactAgentBody(body) : null;
  });
}

export const OPTIONS = publicOptions;
