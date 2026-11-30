import type { AgentDetail } from "@/lib/data/agents";

/**
 * Who may see an agent's pages. A page stays public once the agent has been published, even after its
 * owner unpublishes it: unpublishing only takes it off the leaderboard, it never hides the record.
 */
export const canViewAgent = (detail: AgentDetail, address: string | null): boolean =>
  detail.agent.published_at !== null || detail.agent.first_published_at !== null || address === detail.agent.owner;
