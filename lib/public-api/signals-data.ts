import "server-only";

import { agentParams, type AgentRow } from "@/lib/agents/plan";
import { getMarket, RUNNER_MARKET_HOURS } from "@/lib/data/market";
import { db } from "@/lib/supabase";

import { DISCLAIMER } from "./format";
import { SIGNAL_SOURCE_AGENT_ID, volTrendSignals } from "./signals";

/**
 * The body of GET /api/public/v1/signals/vol-trend: the rule, markets and positions come from the paper
 * twin of Vol Trend Portfolio 2x; prices from the same market data the hourly runner uses. null = the
 * source agent is missing (the route then answers not found).
 */
export async function volTrendBody() {
  const client = db();
  const [agent, positions, market] = await Promise.all([
    client.from("agents").select("id, strategy, params, token_addresses, status").eq("id", SIGNAL_SOURCE_AGENT_ID).maybeSingle(),
    client.from("positions").select("token_address, side").eq("agent_id", SIGNAL_SOURCE_AGENT_ID),
    getMarket(client, { perps: true, hours: RUNNER_MARKET_HOURS }),
  ]);
  if (agent.error) throw new Error(`Loading the signal source failed: ${agent.error.message}`);
  if (positions.error) throw new Error(`Loading the signal source's positions failed: ${positions.error.message}`);
  if (!agent.data) return null;

  const row = agent.data as unknown as AgentRow;
  const byAddress = new Map(market.tokens.map((token) => [token.address, token]));
  const markets = row.token_addresses.flatMap((address) => {
    const token = byAddress.get(address);
    return token ? [{ address, symbol: token.symbol, closes: token.closes, funding: token.funding }] : [];
  });
  const held = Object.fromEntries((positions.data ?? []).map((position) => [position.token_address as string, position.side === "short" ? ("short" as const) : ("long" as const)]));

  return {
    signal: "vol-trend",
    ...volTrendSignals({ params: agentParams(row), markets, hours: market.hours, startTs: market.startTs, held }),
    source: {
      agentId: SIGNAL_SOURCE_AGENT_ID,
      proof: `https://zolvaagent.app/agents/${SIGNAL_SOURCE_AGENT_ID}/proof`,
      rule: "Vol Trend, long and short with a funding filter, 1,200 hour average, 3% band. Same rule as the real money agent Vol Trend Portfolio 2x on Lighter.",
    },
    note: "entry is what an agent with no position would do this hour; held is what the paper twin holds. Between the long and short levels the rule keeps whatever it already holds, so entry none is not the same as being out. Beta: free for now, the shape may change.",
    disclaimer: DISCLAIMER,
  };
}
