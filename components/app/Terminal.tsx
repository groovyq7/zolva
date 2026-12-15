"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { TerminalChart } from "@/components/app/TerminalChart";
import { TerminalTrade, type LoginMethod } from "@/components/app/TerminalTrade";
import { LighterBadge } from "@/components/ui/LighterBadge";
import { TrackedLink } from "@/components/ui/TrackedLink";
import { percent, points } from "@/lib/format";
import { formatPrice, LIGHTER_API, sideWord, TIMEFRAMES, type Timeframe } from "@/lib/terminal/chart";
import { TERMINAL_MARKETS, VOL_TREND_PROOF_PATH, type TerminalMarket } from "@/lib/terminal/markets";
import { secondsToNextPanel, type AgentView, type DecisionView, type Side, type TerminalPanel, type TradeView } from "@/lib/terminal/panel";
import { volTrendStudioHref } from "@/lib/terminal/studio-preset";

/** Live numbers of one market from Lighter's public API (orderBookDetails), read in the browser. */
type LiveStats = { price: number; at: number; change24h: number; high24h: number; low24h: number; volume24h: number; openInterestUsd: number };

async function fetchStats(marketId: number, signal: AbortSignal): Promise<LiveStats | null> {
  const response = await fetch(`${LIGHTER_API}/orderBookDetails?market_id=${marketId}`, { signal });
  if (!response.ok) return null;
  const body = (await response.json()) as { order_book_details?: Record<string, unknown>[] };
  const row = body.order_book_details?.[0];
  const price = Number(row?.last_trade_price);
  if (!row || !(price > 0)) return null;
  return {
    price,
    at: Date.now() / 1000,
    change24h: Number(row.daily_price_change) || 0,
    high24h: Number(row.daily_price_high) || price,
    low24h: Number(row.daily_price_low) || price,
    volume24h: Number(row.daily_quote_token_volume) || 0,
    openInterestUsd: Number(row.open_interest_usd) || 0,
  };
}

/**
 * Polls Lighter every `everyMs` for these markets while the tab is visible. Lighter's websocket refuses some
 * regions (it answered "restricted jurisdiction" from the build machine on 2026-12-14), and a terminal that only
 * reads must work everywhere, so it uses the public REST API.
 */
function useLiveStats(markets: readonly TerminalMarket[], everyMs: number): Record<number, LiveStats> {
  const [stats, setStats] = useState<Record<number, LiveStats>>({});
  const ids = markets.map((market) => market.lighterMarketId).join(",");
  useEffect(() => {
    const list = ids.split(",").map(Number);
    let controller = new AbortController();
    const load = async () => {
      if (document.visibilityState === "hidden") return;
      controller.abort();
      controller = new AbortController();
      const signal = controller.signal;
      const rows = await Promise.all(list.map((id) => fetchStats(id, signal).catch(() => null)));
      if (signal.aborted) return;
      setStats((current) => {
        const next = { ...current };
        rows.forEach((row, index) => {
          if (row) next[list[index]] = row;
        });
        return next;
      });
    };
    void load();
    const timer = window.setInterval(load, everyMs);
    const onVisible = () => void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ids, everyMs]);
  return stats;
}

/** Re-reads the panel once the next hourly snapshot exists (agents decide once an hour). */
/**
 * The panel, refreshed when the next hourly snapshot is due. With `pending` (the server had no snapshot yet this
 * hour) the first load runs at once, and `loading` is true until it answers.
 */
function useHourlyPanel(symbol: string, initial: TerminalPanel | null, pending: boolean): { panel: TerminalPanel | null; loading: boolean } {
  // Results are kept only while the server's panel is the one they replaced: a new page (market) starts from its own.
  const [refreshed, setRefreshed] = useState<{ from: TerminalPanel | null; panel: TerminalPanel | null } | null>(null);
  useEffect(() => {
    let timer = 0;
    let first = pending;
    const schedule = () => {
      const delay = first ? 0 : (secondsToNextPanel(Date.now() / 1000) + 5) * 1000;
      first = false;
      timer = window.setTimeout(async () => {
        let next: TerminalPanel | null = null;
        try {
          const response = await fetch(`/api/terminal/${symbol}`);
          if (response.ok) next = (await response.json()) as TerminalPanel;
        } catch {
          // Keep the last panel; try again next hour.
        }
        // A failed first load ends the loading state (the panel then says it is unavailable); a failed refresh keeps the last panel.
        setRefreshed((previous) => {
          const last = previous?.from === initial ? previous.panel : initial;
          return { from: initial, panel: next ?? last };
        });
        schedule();
      }, delay);
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, [symbol, initial, pending]);
  const current = refreshed && refreshed.from === initial ? refreshed : null;
  return { panel: current ? current.panel : initial, loading: pending && current === null };
}

const signedPct = (value: number, digits = 2) => percent(value, { digits });
const toneOf = (value: number) => (value > 0 ? "gain" : value < 0 ? "loss" : "");
const hourLabel = (seconds: number) => `${new Date(seconds * 1000).toISOString().slice(11, 16)} UTC`;
const dayHourLabel = (seconds: number) => `${new Date(seconds * 1000).toISOString().slice(5, 16).replace("T", " ")} UTC`;
const compactUsd = (value: number) => `$${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;

function SideChip({ side, label }: { side: Side | "long" | "short" | "cash"; label?: string }) {
  const kind = side === "short" ? "short" : side === "long" ? "long" : "flat";
  return <span className={`term-chip term-chip--${kind}`}>{label ?? (kind === "flat" ? "Flat" : kind === "long" ? "Long" : "Short")}</span>;
}

/** What an agent did with this market in its newest hour, as a chip. */
function DecisionChip({ decision }: { decision: DecisionView }) {
  if (decision.action === "hold") return <SideChip side={decision.side} label={decision.side === "flat" ? "Wait" : `Hold ${decision.side}`} />;
  const side = decision.action === "short" || decision.action === "sell" ? "short" : "long";
  return <SideChip side={side} label={sideWord(decision.action).replace(/^./, (letter) => letter.toUpperCase())} />;
}

function TradeChip({ trade }: { trade: TradeView }) {
  const side = trade.side === "short" || trade.side === "sell" ? "short" : "long";
  return <SideChip side={side} label={sideWord(trade.side).replace(/^./, (letter) => letter.toUpperCase())} />;
}

/** "48 hours" or "7 days": how far back the markers and recent trades reach. */
const windowLabel = (hours: number) => (hours % 24 === 0 && hours > 48 ? `${hours / 24} days` : `${hours} hours`);

function AgentRow({ agent, symbol }: { agent: AgentView; symbol: string }) {
  return (
    <li className="term-agent-row">
      <Link className="term-agent" href={agent.proof}>
        <span className="term-agent__name">
          {agent.name}
          <span className={`term-badge${agent.badge === "Live" ? " term-badge--live" : agent.badge === "Tested" ? " term-badge--tested" : ""}`}>{agent.badge === "Live" ? "Live · real money" : agent.badge}</span>
        </span>
        <span className={`term-agent__ret ${toneOf(agent.returnPct)}`}>{signedPct(agent.returnPct)}</span>
        <span className="term-agent__meta">
          <SideChip side={agent.side} /> Max drop {agent.maxDrawdownPct.toFixed(1)}%
        </span>
        <span className="term-agent__vs">
          <b className={toneOf(agent.vsHoldingPts)}>{points(agent.vsHoldingPts)}</b> vs holding
        </span>
      </Link>
      {agent.copy && (
        <TrackedLink className="term-agent__copy" href={agent.copy} title={`Start a paper agent from the rules of ${agent.name}`} event="first_agent_cta" detail={`terminal_copy ${symbol}`}>
          <i className="ph ph-copy" aria-hidden="true" />
          Copy to Studio
        </TrackedLink>
      )}
    </li>
  );
}

function ZolvaSays({ market, panel, price, loading }: { market: TerminalMarket; panel: TerminalPanel | null; price: number | null; loading: boolean }) {
  const signal = panel?.market.signal ?? null;
  const asOf = panel?.asOf ? Date.parse(panel.asOf) / 1000 : null;
  const decimals = market.priceDecimals;
  const shown = price ?? signal?.price ?? null;
  return (
    <section className="term-panel term-says" aria-labelledby="term-says-title">
      <div className="term-says__head">
        <h2 className="term-says__title" id="term-says-title">
          <span className="term-live-dot" aria-hidden="true" />
          Zolva says
        </h2>
        {asOf !== null && (
          <span className="term-faint">
            Rule hour {hourLabel(asOf)} · next {hourLabel(asOf + 3600)}
          </span>
        )}
      </div>
      {loading ? (
        <p className="term-muted term-loading" aria-busy="true">Reading this hour&apos;s Vol Trend regime…</p>
      ) : !signal ? (
        <p className="term-muted">The Vol Trend signal is not available right now. The chart still loads from Lighter.</p>
      ) : (
        <div className={`term-regime term-regime--${signal.tone}`}>
          <div className="term-regime__label">Vol Trend regime</div>
          <div className="term-regime__value">{signal.regime}</div>
          <p className="term-regime__why">{signal.reasoning}</p>
          <ul className="term-checks">
            {signal.average !== null && shown !== null && (
              <li>
                <span className={`term-check${(shown < (signal.shortBelow ?? 0)) || (signal.longAbove !== null && shown > signal.longAbove) ? " term-check--met" : ""}`} aria-hidden="true">
                  {shown < (signal.shortBelow ?? 0) || (signal.longAbove !== null && shown > signal.longAbove) ? "✓" : "–"}
                </span>
                Price ${formatPrice(shown, decimals)} vs 1,200 hour average ${formatPrice(signal.average, decimals)}
              </li>
            )}
            {signal.fundingAnnualPct !== null && (
              <li>
                <span className={`term-check${signal.shortsAllowed ? " term-check--met" : ""}`} aria-hidden="true">
                  {signal.shortsAllowed ? "✓" : "–"}
                </span>
                7 day funding {signedPct(signal.fundingAnnualPct, 1)} a year{signal.shortsAllowed ? ": shorts allowed" : ": shorts blocked"}
              </li>
            )}
          </ul>
          <p className="term-regime__foot">
            {signal.longAbove !== null && <>Long above ${formatPrice(signal.longAbove, decimals)} · </>}
            {signal.shortBelow !== null && <>short below ${formatPrice(signal.shortBelow, decimals)} · </>}
            <Link href="/docs/public-api">How the rule works</Link> · <Link href={VOL_TREND_PROOF_PATH}>Proof</Link>
          </p>
        </div>
      )}
    </section>
  );
}

type Tab = "decisions" | "trades";

function ActivityTabs({ panel, loading }: { panel: TerminalPanel | null; loading: boolean }) {
  const [tab, setTab] = useState<Tab>("decisions");
  const decisions = panel?.market.decisions ?? [];
  const trades = (panel?.market.trades ?? []).slice(0, 30);
  return (
    <section className="term-panel term-activity" aria-label="Agent activity">
      <div className="term-tabs" role="tablist">
        <button className="term-tab" role="tab" type="button" aria-selected={tab === "decisions"} onClick={() => setTab("decisions")}>
          Agent decisions
        </button>
        <button className="term-tab" role="tab" type="button" aria-selected={tab === "trades"} onClick={() => setTab("trades")}>
          Recent trades
        </button>
      </div>
      {loading ? (
        <p className="term-empty term-loading" aria-busy="true">Loading agent activity…</p>
      ) : tab === "decisions" ? (
        decisions.length ? (
          <ul className="term-feed">
            {decisions.map((decision) => (
              <li key={`${decision.agentId}-${decision.ts}`}>
                <time>{hourLabel(decision.ts)}</time>
                <Link className="term-feed__who" href={`/agents/${decision.agentId}`}>
                  {decision.agentName}
                </Link>
                <DecisionChip decision={decision} />
                <span className="term-feed__why">{decision.reasoning}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="term-empty">No published agent decided on this market in the last hour.</p>
        )
      ) : trades.length ? (
        <ul className="term-feed">
          {trades.map((trade) => (
            <li key={`${trade.agentId}-${trade.ts}-${trade.side}`}>
              <time>{dayHourLabel(trade.ts + 3600)}</time>
              <Link className="term-feed__who" href={`/agents/${trade.agentId}`}>
                {trade.agentName}
              </Link>
              <TradeChip trade={trade} />
              <span className="term-feed__why">{trade.reasoning || "No reason stored for this trade."}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="term-empty">No agent traded this market in the last {windowLabel(panel?.tradeHours ?? 48)}.</p>
      )}
    </section>
  );
}

/** Zolva Terminal v0: read-only. No orders, no real money; manual orders on the user's own Lighter account are v1. */
export function Terminal({
  market,
  panel: initialPanel,
  pending = false,
  tradingBlocked = false,
  loginMethod = null,
}: {
  market: TerminalMarket;
  panel: TerminalPanel | null;
  pending?: boolean;
  /** The visitor's country may not trade real money (LIVE_BLOCKED_COUNTRIES, which includes Lighter's list). */
  tradingBlocked?: boolean;
  /** How the visitor logged in (cookie): Privy signs for email and Google, the browser wallet otherwise. */
  loginMethod?: LoginMethod;
}) {
  const { panel, loading } = useHourlyPanel(market.symbol, initialPanel, pending);
  const [timeframe, setTimeframe] = useState<Timeframe>("1h");
  const [showTrades, setShowTrades] = useState(true);
  // The open market every 5 seconds, the list every 30.
  const current = useLiveStats([market], 5_000)[market.lighterMarketId] ?? null;
  const all = useLiveStats(TERMINAL_MARKETS, 30_000);
  const signal = panel?.market.signal ?? null;
  const agents = panel?.market.agents ?? [];
  const overview = new Map((panel?.overview ?? []).map((row) => [row.symbol, row]));
  const live = current ?? all[market.lighterMarketId] ?? null;

  return (
    <div className="term">
      <nav className="term-panel term-markets" aria-label="Perps markets">
        <div className="term-panel__title">Perps · Vol Trend now</div>
        <ul className="term-markets__list">
          {TERMINAL_MARKETS.map((entry) => {
            const stats = entry.symbol === market.symbol ? live : all[entry.lighterMarketId];
            const row = overview.get(entry.symbol);
            return (
              <li key={entry.symbol}>
                <Link className="term-market" href={`/trade/${entry.symbol}`} aria-current={entry.symbol === market.symbol ? "page" : undefined}>
                  <span className="term-market__symbol">{entry.symbol}</span>
                  <span className="term-market__price">{stats ? `$${formatPrice(stats.price, entry.priceDecimals)}` : "…"}</span>
                  <span>{row ? <SideChip side={row.held} label={row.held === "cash" ? "Flat" : undefined} /> : null}</span>
                  <span className={`term-market__change ${stats ? toneOf(stats.change24h) : ""}`}>{stats ? signedPct(stats.change24h) : ""}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="term-markets__note">Chip: what the Vol Trend rule holds this hour. Prices live from Lighter.</p>
      </nav>

      <div className="term-center">
        <header className="term-panel term-head">
          <div>
            <h1 className="term-head__name">
              <strong>{market.symbol}</strong> {market.name} · Lighter
            </h1>
            <div className="term-head__price">{live ? `$${formatPrice(live.price, market.priceDecimals)}` : "…"}</div>
          </div>
          <dl className="term-stats">
            <div>
              <dt>24h</dt>
              <dd className={live ? toneOf(live.change24h) : ""}>{live ? signedPct(live.change24h) : "–"}</dd>
            </div>
            <div>
              <dt>24h range</dt>
              <dd>{live ? `${formatPrice(live.low24h, market.priceDecimals)} – ${formatPrice(live.high24h, market.priceDecimals)}` : "–"}</dd>
            </div>
            <div>
              <dt>24h volume</dt>
              <dd>{live ? compactUsd(live.volume24h) : "–"}</dd>
            </div>
            <div>
              <dt>Open interest</dt>
              <dd>{live ? compactUsd(live.openInterestUsd) : "–"}</dd>
            </div>
            <div>
              <dt>Funding (7d avg)</dt>
              <dd>{signal?.fundingAnnualPct != null ? `${signedPct(signal.fundingAnnualPct, 1)} / yr` : "–"}</dd>
            </div>
            <div>
              <dt>Zolva agents</dt>
              <dd>{agents.length} trading</dd>
            </div>
          </dl>
        </header>

        <section className="term-panel term-chart-panel" aria-label="Chart">
          <div className="term-toolbar" role="toolbar" aria-label="Timeframe">
            {TIMEFRAMES.map((entry) => (
              <button key={entry.id} className="term-tf" type="button" aria-pressed={timeframe === entry.id} onClick={() => setTimeframe(entry.id)}>
                {entry.id}
              </button>
            ))}
            <label className="term-toggle">
              <input type="checkbox" role="switch" checked={showTrades} onChange={(event) => setShowTrades(event.target.checked)} />
              <span>Show agent trades</span>
            </label>
          </div>
          <TerminalChart market={market} timeframe={timeframe} live={live} trades={panel?.market.trades ?? []} showTrades={showTrades} />
          <p className="term-chart-legend">
            Markers: L long · S short · C cover · X close, from published Zolva agents over the last {windowLabel(panel?.tradeHours ?? 48)}. Hover a marker for the agent&apos;s reason.
          </p>
        </section>

        <ActivityTabs panel={panel} loading={loading} />
      </div>

      <aside className="term-right" aria-label="Trade and Zolva says">
        <TerminalTrade market={market} lastPrice={live?.price ?? null} blocked={tradingBlocked} loginMethod={loginMethod} />

        <ZolvaSays market={market} panel={panel} price={live?.price ?? null} loading={loading} />

        <section className="term-panel term-agents">
          <div className="term-panel__title">Agents on {market.symbol} · vs holding</div>
          {loading ? (
            <p className="term-muted term-loading" aria-busy="true">Loading Zolva&apos;s agents on {market.symbol}…</p>
          ) : agents.length ? (
            <ul className="term-agents__list">
              {agents.map((agent) => (
                <AgentRow key={agent.id} agent={agent} symbol={market.symbol} />
              ))}
            </ul>
          ) : (
            <p className="term-empty">No published agent trades {market.symbol} yet.</p>
          )}
          <p className="term-agents__note">Whole-agent return and worst drop since launch, against holding the same markets. Tap an agent for its proof.</p>
        </section>

        <section className="term-panel term-cta">
          <h2 className="term-cta__title">Run this as your own agent</h2>
          <p>
            Start from the Vol Trend rule on {market.symbol} with virtual dollars and real prices. It decides every hour and explains each move.
          </p>
          <TrackedLink className="button button--primary term-cta__button" href={volTrendStudioHref(market.symbol)} event="first_agent_cta" detail={`terminal_make ${market.symbol}`}>
            Make this an agent
          </TrackedLink>
          <p className="term-disclaimer">Paper trading with virtual money. Past results do not predict future results. Not investment advice.</p>
          <div className="term-credit">
            <LighterBadge height={22} />
            <span className="term-faint">
              Chart by{" "}
              <a href="https://www.tradingview.com/lightweight-charts/" target="_blank" rel="noopener noreferrer">
                TradingView Lightweight Charts
              </a>
            </span>
          </div>
        </section>
      </aside>
    </div>
  );
}
