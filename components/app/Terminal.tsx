"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

import { TerminalChart } from "@/components/app/TerminalChart";
import { OrdersTab, PositionsTab, TradePanel, useOwnChart, usePositionCount, type LoginMethod } from "@/components/app/TerminalTrade";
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

type Tab = "positions" | "orders" | "decisions" | "trades" | "agents";

/** Agent decisions on this market in the newest hour. */
function DecisionsFeed({ panel, loading }: { panel: TerminalPanel | null; loading: boolean }) {
  const decisions = panel?.market.decisions ?? [];
  if (loading) return <p className="term-empty term-loading" aria-busy="true">Loading agent activity…</p>;
  if (!decisions.length) return <p className="term-empty">No published agent decided on this market in the last hour.</p>;
  return (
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
  );
}

/** Agent trades on this market in the trade window (the chart's markers). */
function TradesFeed({ panel, loading }: { panel: TerminalPanel | null; loading: boolean }) {
  const trades = (panel?.market.trades ?? []).slice(0, 30);
  if (loading) return <p className="term-empty term-loading" aria-busy="true">Loading agent activity…</p>;
  if (!trades.length) return <p className="term-empty">No agent traded this market in the last {windowLabel(panel?.tradeHours ?? 48)}.</p>;
  return (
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
  );
}

/** Zolva's published agents on this market, with their proof and Copy to Studio. */
function AgentsList({ market, panel, loading }: { market: TerminalMarket; panel: TerminalPanel | null; loading: boolean }) {
  const agents = panel?.market.agents ?? [];
  if (loading) return <p className="term-empty term-loading" aria-busy="true">Loading Zolva&apos;s agents on {market.symbol}…</p>;
  return (
    <>
      {agents.length ? (
        <ul className="term-agents__list">
          {agents.map((agent) => (
            <AgentRow key={agent.id} agent={agent} symbol={market.symbol} />
          ))}
        </ul>
      ) : (
        <p className="term-empty">No published agent trades {market.symbol} yet.</p>
      )}
      <div className="term-agents__foot">
        <span>Whole-agent return and worst drop since launch, against holding the same markets. Paper trading, virtual money.</span>
        <TrackedLink className="tp-link" href={volTrendStudioHref(market.symbol)} event="first_agent_cta" detail={`terminal_make ${market.symbol}`}>
          Make the Vol Trend rule your own agent
        </TrackedLink>
      </div>
    </>
  );
}

/** Your Lighter positions and orders, then what Zolva's agents do on this market. */
function BottomTabs({
  market,
  panel,
  loading,
  prices,
  chosen,
  onChoose,
}: {
  market: TerminalMarket;
  panel: TerminalPanel | null;
  loading: boolean;
  prices: Record<number, number>;
  chosen: Tab | null;
  onChoose: (tab: Tab) => void;
}) {
  const positions = usePositionCount();
  // Until the visitor picks a tab: their positions when they have any, otherwise what the agents decided.
  const tab: Tab = chosen ?? (positions ? "positions" : "decisions");
  const agents = panel?.market.agents.length ?? 0;
  const tabs: { id: Tab; label: string }[] = [
    { id: "positions", label: positions ? `Positions (${positions})` : "Positions" },
    { id: "orders", label: "Open orders" },
    { id: "decisions", label: "Agent decisions" },
    { id: "trades", label: "Agent trades" },
    { id: "agents", label: agents ? `Zolva agents (${agents})` : "Zolva agents" },
  ];
  return (
    <section id="term-bottom" className="term-bottom" aria-label="Positions, orders and agent activity">
      <div className="term-tabs" role="tablist">
        {tabs.map((entry) => (
          <button key={entry.id} className="term-tab" role="tab" type="button" aria-selected={tab === entry.id} onClick={() => onChoose(entry.id)}>
            {entry.label}
          </button>
        ))}
      </div>
      <div className="term-bottom__body" role="tabpanel">
        {tab === "positions" && <PositionsTab market={market} prices={prices} />}
        {tab === "orders" && <OrdersTab market={market} />}
        {tab === "decisions" && <DecisionsFeed panel={panel} loading={loading} />}
        {tab === "trades" && <TradesFeed panel={panel} loading={loading} />}
        {tab === "agents" && <AgentsList market={market} panel={panel} loading={loading} />}
      </div>
    </section>
  );
}

/** The market picker: the symbol as a button, the six markets with price, 24h and the Vol Trend side in a menu. */
function MarketPicker({ market, stats, overview }: { market: TerminalMarket; stats: Record<number, LiveStats>; overview: Map<string, { held: "long" | "short" | "cash" }> }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !(event.target as Element).closest(".term-picker")) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div className="term-picker">
      <button type="button" className="term-picker__button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <h1 className="term-picker__symbol">{market.symbol}</h1>
        <i className="ph ph-caret-down" aria-hidden="true" />
      </button>
      {open && (
        <div className="term-picker__menu" role="menu">
          <div className="term-picker__head">
            <span>Market</span>
            <span>Price</span>
            <span>24h</span>
            <span>Vol Trend</span>
          </div>
          {TERMINAL_MARKETS.map((entry) => {
            const row = stats[entry.lighterMarketId];
            const held = overview.get(entry.symbol)?.held;
            return (
              <Link key={entry.symbol} role="menuitem" className="term-picker__row" href={`/trade/${entry.symbol}`} aria-current={entry.symbol === market.symbol ? "page" : undefined} onClick={() => setOpen(false)}>
                <span>
                  <b>{entry.symbol}</b> <span className="term-faint">{entry.name}</span>
                </span>
                <span>{row ? `$${formatPrice(row.price, entry.priceDecimals)}` : "…"}</span>
                <span className={row ? toneOf(row.change24h) : ""}>{row ? signedPct(row.change24h) : ""}</span>
                <span>{held ? <SideChip side={held} label={held === "cash" ? "Flat" : undefined} /> : null}</span>
              </Link>
            );
          })}
          <p className="term-picker__note">Vol Trend: what Zolva&apos;s rule holds this hour. Prices live from Lighter.</p>
        </div>
      )}
    </div>
  );
}

/** How many of the published agents on this market hold each side now, largest first (empty sides left out). */
function agentSides(panel: TerminalPanel | null): { side: "long" | "short" | "flat"; count: number }[] {
  const counts = { short: 0, long: 0, flat: 0 };
  for (const agent of panel?.market.agents ?? []) counts[agent.side] += 1;
  return (["short", "long", "flat"] as const)
    .map((side) => ({ side, count: counts[side] }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);
}

/**
 * One line of what Zolva's Vol Trend rule says on this market, and next to it what the published agents hold, so the
 * rule reads as one voice among them. The full reasoning opens under it; the agent count opens the agents tab.
 */
function SaysStrip({
  market,
  panel,
  price,
  loading,
  onAgents,
}: {
  market: TerminalMarket;
  panel: TerminalPanel | null;
  price: number | null;
  loading: boolean;
  onAgents: () => void;
}) {
  const [open, setOpen] = useState(false);
  const signal = panel?.market.signal ?? null;
  const sides = agentSides(panel);
  return (
    <section className={`term-strip${signal ? ` term-strip--${signal.tone}` : ""}`} aria-label="Zolva says">
      <div className="term-strip__line">
        <span className="term-live-dot" aria-hidden="true" />
        <span className="term-strip__who">Zolva says</span>
        {loading ? (
          <span className="term-muted term-loading">Reading this hour&apos;s Vol Trend regime…</span>
        ) : signal ? (
          <>
            <b className="term-strip__regime">Vol Trend · {signal.regime}</b>
            <span className="term-strip__why">{signal.reasoning}</span>
          </>
        ) : (
          <span className="term-muted">The Vol Trend signal is not available right now.</span>
        )}
        {sides.length > 0 && (
          <button type="button" className="term-strip__agents" onClick={onAgents} title="What Zolva's published agents on this market hold now">
            <span className="term-strip__agents-label">Agents</span>
            {sides.map((entry) => (
              <span key={entry.side} className={`term-strip__count term-strip__count--${entry.side}`}>
                {entry.count} {entry.side}
              </span>
            ))}
          </button>
        )}
        {signal && (
          <button type="button" className="tp-link term-strip__more" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? "Less" : "Why"}
          </button>
        )}
      </div>
      {open && <ZolvaSays market={market} panel={panel} price={price} loading={loading} />}
    </section>
  );
}

/*
 * The divider between the chart and the tabs (desktop grid only): drag it, or focus it and use the arrow keys, to
 * give the chart or the tabs more room. The tabs' height is kept in this browser; a double click resets it.
 */
const BOTTOM_HEIGHT_KEY = "zolva_term_bottom_h";
const BOTTOM_HEIGHT_EVENT = "zolva:term-bottom-h";
const BOTTOM_MIN = 120;
const BOTTOM_DEFAULT = 280;
// The chart keeps at least this much: the tabs may take the rest of the window below the bar and strip.
const CHART_MIN = 300;

function bottomMax(): number {
  return Math.max(BOTTOM_MIN, window.innerHeight - 52 - 120 - CHART_MIN);
}

function storedBottomHeight(): number | null {
  const value = Number(window.localStorage.getItem(BOTTOM_HEIGHT_KEY));
  return Number.isFinite(value) && value >= BOTTOM_MIN ? value : null;
}

function saveBottomHeight(height: number | null): void {
  if (height === null) window.localStorage.removeItem(BOTTOM_HEIGHT_KEY);
  else window.localStorage.setItem(BOTTOM_HEIGHT_KEY, String(Math.round(height)));
  window.dispatchEvent(new Event(BOTTOM_HEIGHT_EVENT));
}

function subscribeBottomHeight(listener: () => void): () => void {
  window.addEventListener(BOTTOM_HEIGHT_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(BOTTOM_HEIGHT_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

/** The tabs' height the visitor chose (null: the layout's default), and the handle that changes it. */
function useBottomHeight() {
  const saved = useSyncExternalStore(subscribeBottomHeight, storedBottomHeight, () => null);
  // While dragging, the height follows the pointer without writing storage on every move.
  const [dragging, setDragging] = useState<number | null>(null);
  const start = useRef<{ y: number; height: number } | null>(null);
  const height = dragging ?? saved;
  const clamp = (value: number) => Math.min(bottomMax(), Math.max(BOTTOM_MIN, value));
  const current = () => document.getElementById("term-bottom")?.getBoundingClientRect().height ?? BOTTOM_DEFAULT;

  const handle = {
    onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = { y: event.clientY, height: current() };
      setDragging(start.current.height);
    },
    onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
      if (!start.current) return;
      // Down shrinks the tabs (the chart grows), up grows them.
      setDragging(clamp(start.current.height - (event.clientY - start.current.y)));
    },
    onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
      if (!start.current) return;
      event.currentTarget.releasePointerCapture(event.pointerId);
      start.current = null;
      if (dragging !== null) saveBottomHeight(dragging);
      setDragging(null);
    },
    onDoubleClick() {
      saveBottomHeight(null);
    },
    onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
      const step = event.shiftKey ? 80 : 24;
      if (event.key === "ArrowUp") saveBottomHeight(clamp(current() + step));
      else if (event.key === "ArrowDown") saveBottomHeight(clamp(current() - step));
      else if (event.key === "Home" || event.key === "Escape") saveBottomHeight(null);
      else return;
      event.preventDefault();
    },
  };
  return { height, dragging: dragging !== null, handle };
}

/**
 * Zolva Terminal: a perps exchange layout (market bar, chart, tabs under it, order panel on the right) on the user's
 * own Lighter account, with Zolva's agents on top: their trades on the chart, the Vol Trend regime in one line, and
 * their decisions and proof in the tabs.
 */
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
  const [bottomTab, setBottomTab] = useState<Tab | null>(null);
  const own = useOwnChart(market);
  const bottom = useBottomHeight();
  const termStyle = bottom.height ? ({ "--term-bottom-h": `${bottom.height}px` } as CSSProperties) : undefined;
  // The agent count in the Zolva says strip opens the agents tab and brings it into view (it sits below the fold on phones).
  const showAgents = () => {
    setBottomTab("agents");
    document.getElementById("term-bottom")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };
  // The open market every 5 seconds, the list every 30.
  const current = useLiveStats([market], 5_000)[market.lighterMarketId] ?? null;
  const all = useLiveStats(TERMINAL_MARKETS, 30_000);
  const signal = panel?.market.signal ?? null;
  const overview = new Map((panel?.overview ?? []).map((row) => [row.symbol, row]));
  const live = current ?? all[market.lighterMarketId] ?? null;
  const stats = live ? { ...all, [market.lighterMarketId]: live } : all;
  const prices = Object.fromEntries(Object.entries(stats).map(([id, row]) => [id, row.price])) as Record<number, number>;

  return (
    <div className={`term${bottom.dragging ? " is-resizing" : ""}`} style={termStyle}>
      <header className="term-bar">
        <MarketPicker market={market} stats={stats} overview={overview} />
        <div className="term-bar__price">
          <b className={live ? toneOf(live.change24h) : ""}>{live ? formatPrice(live.price, market.priceDecimals) : "…"}</b>
          <span className="term-faint">{market.name} · Lighter</span>
        </div>
        <dl className="term-bar__stats">
          <div>
            <dt>24h change</dt>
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
            <dt>Funding 7d</dt>
            <dd>{signal?.fundingAnnualPct != null ? `${signedPct(signal.fundingAnnualPct, 1)} / yr` : "–"}</dd>
          </div>
        </dl>
      </header>

      <SaysStrip market={market} panel={panel} price={live?.price ?? null} loading={loading} onAgents={showAgents} />

      <section className="term-chart-panel" aria-label="Chart">
        <div className="term-toolbar" role="toolbar" aria-label="Timeframe">
          {TIMEFRAMES.map((entry) => (
            <button key={entry.id} className="term-tf" type="button" aria-pressed={timeframe === entry.id} onClick={() => setTimeframe(entry.id)}>
              {entry.id}
            </button>
          ))}
          <label className="term-toggle" title={`Markers: L long, S short, C cover, X close, from Zolva's published agents over the last ${windowLabel(panel?.tradeHours ?? 48)}. Hover one for the reason.`}>
            <input type="checkbox" role="switch" checked={showTrades} onChange={(event) => setShowTrades(event.target.checked)} />
            <span>Agent trades</span>
          </label>
        </div>
        <TerminalChart market={market} timeframe={timeframe} live={live} trades={panel?.market.trades ?? []} showTrades={showTrades} own={own} />
      </section>

      <div
        className="term-resize"
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize chart and tabs. Arrow keys move it, Home resets."
        aria-valuemin={BOTTOM_MIN}
        aria-valuenow={bottom.height ?? BOTTOM_DEFAULT}
        tabIndex={0}
        title="Drag to resize. Double click to reset."
        {...bottom.handle}
      />

      <BottomTabs market={market} panel={panel} loading={loading} prices={prices} chosen={bottomTab} onChoose={setBottomTab} />

      <aside className="term-side" aria-label={`Trade ${market.symbol}`}>
        <TradePanel market={market} lastPrice={live?.price ?? null} blocked={tradingBlocked} loginMethod={loginMethod} />
      </aside>

      <footer className="term-foot">
        <LighterBadge height={18} />
        <span>
          Chart by{" "}
          <a href="https://www.tradingview.com/lightweight-charts/" target="_blank" rel="noopener noreferrer">
            TradingView Lightweight Charts
          </a>
        </span>
        <span>Zolva&apos;s agents trade virtual money. Past results do not predict future results. Not investment advice.</span>
      </footer>
    </div>
  );
}
