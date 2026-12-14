import { ImageResponse } from "next/og";

import { getAgentShare, type AgentShare } from "@/lib/share/agent-share";
import { dayAt, percent, signedUsd } from "@/lib/format";
import { BACKGROUND, Brand, COLORS, interFonts, tone } from "@/lib/share/card-kit";
import { db } from "@/lib/supabase";

/**
 * The per agent share card (Open Graph and X card), drawn on request from the agent's own
 * numbers. Design: assets/brand/share-mockup.html. Private or unknown agents get a plain
 * Zolva card, so nothing about them leaks through the image URL.
 */

export const alt = "Zolva agent: return, P&L and value against holding";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

/** SVG paths for the agent (with its fill) and holding lines, scaled to the chart box. */
function chartPaths(curve: [number, number][], width: number, height: number) {
  const values = curve.flat();
  const pad = (Math.max(...values) - Math.min(...values)) * 0.08 || 1;
  const min = Math.min(...values) - pad;
  const max = Math.max(...values) + pad;
  const x = (index: number) => (curve.length === 1 ? width : (index / (curve.length - 1)) * width);
  const y = (value: number) => height - ((value - min) / (max - min)) * height;
  const line = (key: 0 | 1) => curve.map((point, index) => `${index ? "L" : "M"}${x(index).toFixed(1)} ${y(point[key]).toFixed(1)}`).join(" ");
  const agent = line(0);
  return { agent, hold: line(1), fill: `${agent} L${width} ${height} L0 ${height} Z` };
}

function AgentCard({ share }: { share: AgentShare }) {
  const chart = chartPaths(share.curve, 600, 190);
  const chip = share.live ? "Real money" : share.perps ? "Paper · Perps" : "Paper";
  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Brand />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: 40,
            padding: "0 18px",
            borderRadius: 999,
            fontSize: 20,
            fontWeight: 500,
            background: share.live ? "rgba(47, 207, 120, 0.14)" : "rgba(152, 150, 255, 0.16)",
            color: share.live ? COLORS.gain : "#b8b3ff",
          }}
        >
          {chip}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", marginTop: 32 }}>
        <div style={{ fontSize: share.name.length > 26 ? 44 : 56, lineHeight: 1.05, fontWeight: 700, letterSpacing: "-0.035em" }}>{share.name}</div>
        <div style={{ marginTop: 16, fontSize: 24, color: COLORS.muted }}>
          {`${share.symbols.slice(0, 4).join(" · ")}${share.symbols.length > 4 ? ` +${share.symbols.length - 4}` : ""}  ·  since ${dayAt(share.createdAt)}`}
        </div>
      </div>

      <div style={{ display: "flex", flex: 1, alignItems: "flex-end", gap: 48, paddingBottom: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", width: 400, gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 20, color: COLORS.muted }}>Return</div>
            <div style={{ fontSize: 64, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.04em", marginTop: 6, color: tone(share.returnPct) }}>{percent(share.returnPct)}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 20, color: COLORS.muted }}>P&amp;L</div>
            <div style={{ fontSize: 40, lineHeight: 1, fontWeight: 700, letterSpacing: "-0.04em", marginTop: 6, color: tone(share.pnlUsd) }}>{signedUsd(share.pnlUsd)}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <svg width="600" height="190" viewBox="0 0 600 190">
            <defs>
              <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#8075ff" stopOpacity="0.22" />
                <stop offset="1" stopColor="#8075ff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={chart.fill} fill="url(#fill)" />
            <path d={chart.hold} fill="none" stroke={COLORS.hold} strokeWidth="3" strokeDasharray="8 7" />
            <path d={chart.agent} fill="none" stroke={COLORS.purple} strokeWidth="4" strokeLinejoin="round" />
          </svg>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 22, marginTop: 10, fontSize: 18, color: COLORS.muted }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 22, height: 3, background: COLORS.purple }} />
              Agent
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ width: 22, height: 0, borderTop: `3px dashed ${COLORS.hold}` }} />
              {`Holding ${percent(share.holdReturnPct)}`}
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 18, color: COLORS.faint }}>
        <div style={{ display: "flex", gap: 10 }}>
          <span style={{ color: "rgba(246, 247, 244, 0.85)", fontWeight: 500 }}>zolvaagent.app</span>
          <span>· every decision public</span>
        </div>
        <div style={{ display: "flex" }}>Past results do not predict future results</div>
      </div>
    </div>
  );
}

/** For agents that cannot be shared: the brand and the tagline only. */
function PlainCard() {
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: 32 }}>
      <Brand size={96} />
      <div style={{ fontSize: 56, lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.035em", maxWidth: 1056 }}>Trading agents on Robinhood Chain</div>
      <div style={{ fontSize: 26, color: COLORS.muted }}>zolvaagent.app</div>
    </div>
  );
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [share, fontList] = await Promise.all([getAgentShare(db(), id), interFonts()]);
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: COLORS.bg, backgroundImage: BACKGROUND, color: COLORS.text, fontFamily: "Inter" }}>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "64px 72px 56px" }}>{share ? <AgentCard share={share} /> : <PlainCard />}</div>
      </div>
    ),
    {
      ...size,
      fonts: fontList,
      // New numbers arrive hourly; let X, Telegram and the CDN reuse the image for up to an hour.
      headers: { "Cache-Control": "public, max-age=900, s-maxage=3600" },
    },
  );
}
