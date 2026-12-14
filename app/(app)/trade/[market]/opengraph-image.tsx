import { ImageResponse } from "next/og";

import { BACKGROUND, Brand, COLORS, interFonts } from "@/lib/share/card-kit";
import { formatPrice } from "@/lib/terminal/chart";
import { TERMINAL_MARKETS, terminalMarketOf, type TerminalMarket } from "@/lib/terminal/markets";
import type { OverviewRow, SignalView } from "@/lib/terminal/panel";
import { getTerminalSnapshot } from "@/lib/terminal/panel-data";

/**
 * The terminal's share card (Open Graph and X card) for /trade/<market>: the Vol Trend regime there, the price at the
 * rule hour against the 1,200 hour average, how many Zolva agents trade it, and the regime on every terminal market.
 * Drawn from the same hourly snapshot as the page (edge cached), so a shared link adds no database read. No Lighter
 * call from the server: the price is the one the rule read at the top of the hour.
 */

export const alt = "Zolva Terminal: the Vol Trend regime and Zolva's agents on a Lighter perp";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const SIDE_COLOR = { short: COLORS.loss, long: COLORS.gain, flat: COLORS.text } as const;

const heldWord = (row: OverviewRow) => (row.held === "short" ? "Short" : row.held === "long" ? "Long" : "Flat");
const heldColor = (row: OverviewRow) => (row.held === "short" ? COLORS.loss : row.held === "long" ? COLORS.gain : COLORS.muted);
const usd = (value: number, market: TerminalMarket) => `$${formatPrice(value, market.priceDecimals)}`;

function MarketCard({ market, signal, agents, overview, hour }: { market: TerminalMarket; signal: SignalView | null; agents: number; overview: OverviewRow[]; hour: string | null }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Brand />
        <div style={{ display: "flex", alignItems: "center", height: 40, padding: "0 18px", borderRadius: 999, fontSize: 20, fontWeight: 500, background: "rgba(152, 150, 255, 0.16)", color: "#b8b3ff" }}>
          Zolva Terminal
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 20, marginTop: 30 }}>
        <div style={{ fontSize: 72, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.04em" }}>{market.symbol}</div>
        <div style={{ fontSize: 24, color: COLORS.muted, paddingBottom: 8 }}>{`${market.name} perp on Lighter`}</div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", gap: 14 }}>
        <div style={{ fontSize: 20, color: COLORS.muted }}>{hour ? `Vol Trend at ${hour} UTC` : "Vol Trend"}</div>
        <div style={{ fontSize: 60, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.035em", color: signal ? SIDE_COLOR[signal.tone] : COLORS.text }}>{signal ? signal.regime : "Live chart and agent trades"}</div>
        <div style={{ display: "flex", gap: 28, fontSize: 24, color: COLORS.muted }}>
          {signal?.price != null && signal.average != null && <div style={{ display: "flex" }}>{`Price ${usd(signal.price, market)} vs 1,200 hour average ${usd(signal.average, market)}`}</div>}
          <div style={{ display: "flex" }}>{`${agents} Zolva agent${agents === 1 ? "" : "s"} trade it`}</div>
        </div>
      </div>

      <div style={{ display: "flex", gap: 12, marginBottom: 26 }}>
        {overview.map((row) => (
          <div key={row.symbol} style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1, padding: "12px 14px", borderRadius: 16, background: row.symbol === market.symbol ? "rgba(152, 150, 255, 0.18)" : "rgba(246, 247, 244, 0.06)" }}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>{row.symbol}</div>
            <div style={{ fontSize: 18, color: heldColor(row) }}>{heldWord(row)}</div>
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, color: COLORS.faint }}>
        <div style={{ display: "flex", gap: 10 }}>
          <span style={{ color: "rgba(246, 247, 244, 0.85)", fontWeight: 500 }}>{`zolvaagent.app/trade/${market.symbol}`}</span>
          <span>· virtual dollars, real prices</span>
        </div>
        <div style={{ display: "flex" }}>Not investment advice</div>
      </div>
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ market: string }> }) {
  const market = terminalMarketOf((await params).market) ?? TERMINAL_MARKETS[0];
  const [snapshot, fontList] = await Promise.all([
    getTerminalSnapshot().catch((cause) => {
      // Without the snapshot the card still shows the market and the brand.
      console.error("terminal share card", market.symbol, cause);
      return null;
    }),
    interFonts(),
  ]);
  const panel = snapshot?.markets[market.symbol] ?? null;
  const hour = snapshot?.asOf ? snapshot.asOf.slice(11, 16) : null;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: COLORS.bg, backgroundImage: BACKGROUND, color: COLORS.text, fontFamily: "Inter" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "64px 72px 56px" }}>
          <MarketCard market={market} signal={panel?.signal ?? null} agents={panel?.agents.length ?? 0} overview={snapshot?.overview ?? []} hour={hour} />
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fontList,
      // The regime changes at most hourly; X, Telegram and the CDN may reuse the image for up to an hour.
      headers: { "Cache-Control": "public, max-age=900, s-maxage=3600" },
    },
  );
}
