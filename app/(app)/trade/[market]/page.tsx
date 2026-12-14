import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { Terminal } from "@/components/app/Terminal";
import { terminalMarketOf } from "@/lib/terminal/markets";
import { getTerminalPanel } from "@/lib/terminal/panel-data";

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
  try {
    panel = await getTerminalPanel(market.symbol);
  } catch (cause) {
    // The chart still works from Lighter without the panel; the panel says it is unavailable.
    console.error("terminal page panel", market.symbol, cause);
  }
  return <Terminal market={market} panel={panel} />;
}
