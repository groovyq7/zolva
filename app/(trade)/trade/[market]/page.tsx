import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { Terminal } from "@/components/app/Terminal";
import { countryFromHeaders, isLiveBlockedCountry } from "@/lib/auth/geo";
import { LOGIN_METHOD_COOKIE } from "@/lib/auth/session";
import { terminalMarketOf } from "@/lib/terminal/markets";
import { peekTerminalPanel } from "@/lib/terminal/panel-data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: PageProps<"/trade/[market]">): Promise<Metadata> {
  const market = terminalMarketOf((await params).market);
  if (!market) return { title: "Market not found" };
  return {
    title: `${market.symbol} terminal`,
    description: `${market.name} perp on Lighter (Robinhood Chain): live chart, the Vol Trend regime and what Zolva's agents do on ${market.symbol}, with their proof. Virtual dollars, real prices.`,
  };
}

/**
 * Zolva Terminal v0 (docs/trading-terminal-plan.md): read-only. Prices and candles load in the browser from Lighter;
 * the "Zolva says" panel comes from the hourly snapshot (lib/terminal/panel-data.ts), never from a per-visitor read.
 */
export default async function TradePage({ params }: PageProps<"/trade/[market]">) {
  const segment = (await params).market;
  const market = terminalMarketOf(segment);
  if (!market) notFound();
  // One spelling per market, so the edge cache and links agree.
  if (segment !== market.symbol) redirect(`/trade/${market.symbol}`);
  let panel = null;
  let pending = false;
  try {
    const peeked = await peekTerminalPanel(market.symbol);
    pending = peeked === "pending";
    panel = peeked === "pending" ? null : peeked;
  } catch (cause) {
    // The chart still works from Lighter without the panel; the panel says it is unavailable.
    console.error("terminal page panel", market.symbol, cause);
  }
  // Real money trading follows the same country rule as live agents (it includes Lighter's restricted list).
  const tradingBlocked = isLiveBlockedCountry(countryFromHeaders(await headers()));
  // Display only: how this login signs (Privy window or browser wallet).
  const method = (await cookies()).get(LOGIN_METHOD_COOKIE)?.value;
  const loginMethod = method === "privy" || method === "wallet" ? method : null;
  return <Terminal market={market} panel={panel} pending={pending} tradingBlocked={tradingBlocked} loginMethod={loginMethod} />;
}
