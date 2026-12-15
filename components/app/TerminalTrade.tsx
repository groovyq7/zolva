"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import type { LighterAccount } from "@/lib/live/lighter";
import { formatPrice } from "@/lib/terminal/chart";
import {
  cancelOrder,
  connectAccount,
  forgetSession,
  loadSession,
  ownedAccounts,
  placeOrders,
  readAccount,
  readMarket,
  readOpenOrders,
  setLeverage,
  walletAddress,
  type LighterSession,
} from "@/lib/terminal/lighter-browser";
import { LEVERAGE_CHOICES, MAX_ORDER_USD, planClose, planTicket, type LighterSubAccount, type OpenOrder, type OrderPlanResult, type OrderTicket } from "@/lib/terminal/lighter-trade";
import { TERMINAL_MARKETS, type TerminalMarket } from "@/lib/terminal/markets";

/**
 * Zolva Terminal v1: manual orders on the user's own Lighter account, signed in this browser with Lighter's own
 * signer and sent straight to Lighter (lib/terminal/lighter-browser.ts). Zolva's server is not involved.
 */

// The key lives in localStorage; React reads it through an external store so server and first render agree (null).
const sessionListeners = new Set<() => void>();
let sessionCache: { raw: string | null; value: LighterSession | null } = { raw: null, value: null };
function sessionSnapshot(): LighterSession | null {
  const raw = typeof localStorage === "undefined" ? null : localStorage.getItem("zolva_lighter_key_v1");
  if (raw !== sessionCache.raw) sessionCache = { raw, value: loadSession() };
  return sessionCache.value;
}
const notifySession = () => sessionListeners.forEach((listener) => listener());
function useSession(): LighterSession | null {
  return useSyncExternalStore(
    (listener) => {
      sessionListeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        sessionListeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    sessionSnapshot,
    () => null,
  );
}

const usd = (value: number) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const numberOrUndefined = (text: string) => (text.trim() === "" ? undefined : Number(text));

function Connect({ blocked }: { blocked: boolean }) {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [choice, setChoice] = useState<{ address: string; accounts: LighterSubAccount[] } | null>(null);

  if (blocked) {
    return <p className="term-muted">Trading on Lighter is not available in your country. The chart, the agents and paper trading stay open.</p>;
  }

  const register = async (address: string, accountIndex: number) => {
    setBusy("Sign the message in your wallet (free, not a transaction)…");
    await connectAccount(address, accountIndex);
    notifySession();
  };

  const start = async () => {
    setError(null);
    try {
      setBusy("Connecting your wallet…");
      const address = await walletAddress();
      const accounts = await ownedAccounts(address);
      if (!accounts.length) throw new Error("This wallet has no Lighter account yet. Create and fund one in Lighter's app first, then connect here.");
      if (accounts.length === 1) await register(address, accounts[0].index);
      else setChoice({ address, accounts });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="term-trade__connect">
      <p>
        Trade {""}
        <b>your own Lighter account</b> from here. Zolva makes a trading key in this browser and your wallet signs it once. Orders go from your browser straight to Lighter;
        Zolva never sees the key or holds your money.
      </p>
      <ul className="term-trade__risks">
        <li>Real money. Perps can lose more than you expect quickly, especially with leverage.</li>
        <li>Zolva&apos;s agents and signals are not advice. Past results do not predict future results.</li>
        <li>The key stays in this browser. Anyone with this device can trade your account; disconnect on shared devices.</li>
      </ul>
      <label className="term-trade__check">
        <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} /> I understand and trade at my own risk.
      </label>
      {choice ? (
        <div className="term-trade__accounts">
          <span className="term-faint">Pick the Lighter account to trade:</span>
          {choice.accounts.map((account) => (
            <button
              key={account.index}
              type="button"
              className="button button--ghost"
              disabled={!agreed || busy !== null}
              onClick={() => register(choice.address, account.index).catch((cause) => setError(cause instanceof Error ? cause.message : "Could not connect.")).finally(() => setBusy(null))}
            >
              Account {account.index} · {usd(account.collateral)}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className="button button--primary term-cta__button" disabled={!agreed || busy !== null} onClick={start}>
          Connect Lighter
        </button>
      )}
      {busy && <p className="term-muted term-loading">{busy}</p>}
      {error && <p className="term-trade__error">{error}</p>}
    </div>
  );
}

function OrderForm({ session, market, lastPrice, onSent }: { session: LighterSession; market: TerminalMarket; lastPrice: number | null; onSent: () => void }) {
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [type, setType] = useState<"market" | "limit">("market");
  const [size, setSize] = useState("");
  const [limit, setLimit] = useState("");
  const [postOnly, setPostOnly] = useState(false);
  const [reduceOnly, setReduceOnly] = useState(false);
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");
  const [leverage, setLeverageChoice] = useState<number>(1);
  const [review, setReview] = useState<Extract<OrderPlanResult, { ok: true }> | null>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "error" | "busy"; text: string } | null>(null);

  const ticket = (): OrderTicket => ({
    side,
    type,
    sizeUsd: Number(size),
    limitPrice: type === "limit" ? Number(limit) : undefined,
    postOnly: type === "limit" && postOnly,
    reduceOnly,
    stopLoss: numberOrUndefined(stopLoss),
    takeProfit: numberOrUndefined(takeProfit),
  });

  const prepare = async () => {
    setStatus({ tone: "busy", text: "Reading the market from Lighter…" });
    try {
      const rules = await readMarket(market.lighterMarketId);
      if (!rules) throw new Error("Lighter did not return this market.");
      const plan = planTicket(ticket(), rules, lastPrice ?? rules.lastPrice);
      if (!plan.ok) {
        setStatus({ tone: "error", text: plan.reason });
        return;
      }
      setReview(plan);
      setStatus(null);
    } catch (cause) {
      setStatus({ tone: "error", text: cause instanceof Error ? cause.message : "Could not prepare the order." });
    }
  };

  const send = async () => {
    if (!review) return;
    setStatus({ tone: "busy", text: "Signing in this browser and sending to Lighter…" });
    try {
      await placeOrders(session, review.orders);
      setReview(null);
      setSize("");
      setStatus({ tone: "ok", text: "Sent to Lighter. Positions and orders below update in a few seconds." });
      onSent();
    } catch (cause) {
      setStatus({ tone: "error", text: cause instanceof Error ? cause.message : "Lighter did not take the order." });
    }
  };

  const applyLeverage = async () => {
    setStatus({ tone: "busy", text: `Setting ${leverage}x on ${market.symbol}…` });
    try {
      await setLeverage(session, market.lighterMarketId, leverage);
      setStatus({ tone: "ok", text: `${market.symbol} leverage set to ${leverage}x (cross margin).` });
    } catch (cause) {
      setStatus({ tone: "error", text: cause instanceof Error ? cause.message : "Could not set leverage." });
    }
  };

  const busy = status?.tone === "busy";
  return (
    <div className="term-trade__form">
      <div className="term-trade__seg" role="group" aria-label="Side">
        <button type="button" className={side === "buy" ? "is-buy" : ""} aria-pressed={side === "buy"} onClick={() => setSide("buy")}>
          Buy · Long
        </button>
        <button type="button" className={side === "sell" ? "is-sell" : ""} aria-pressed={side === "sell"} onClick={() => setSide("sell")}>
          Sell · Short
        </button>
      </div>
      <div className="term-trade__seg term-trade__seg--small" role="group" aria-label="Order type">
        <button type="button" aria-pressed={type === "market"} onClick={() => setType("market")}>
          Market
        </button>
        <button type="button" aria-pressed={type === "limit"} onClick={() => setType("limit")}>
          Limit
        </button>
      </div>
      <label className="term-trade__field">
        <span>Size (USD)</span>
        <input inputMode="decimal" placeholder={`10 – ${MAX_ORDER_USD}`} value={size} onChange={(event) => setSize(event.target.value)} />
      </label>
      {type === "limit" && (
        <>
          <label className="term-trade__field">
            <span>Limit price</span>
            <input inputMode="decimal" placeholder={lastPrice ? formatPrice(lastPrice, market.priceDecimals) : ""} value={limit} onChange={(event) => setLimit(event.target.value)} />
          </label>
          <label className="term-trade__check">
            <input type="checkbox" checked={postOnly} onChange={(event) => setPostOnly(event.target.checked)} /> Post only (maker)
          </label>
        </>
      )}
      <label className="term-trade__check">
        <input type="checkbox" checked={reduceOnly} onChange={(event) => setReduceOnly(event.target.checked)} /> Reduce only
      </label>
      {!reduceOnly && (
        <div className="term-trade__pair">
          <label className="term-trade__field">
            <span>Stop loss</span>
            <input inputMode="decimal" placeholder="optional" value={stopLoss} onChange={(event) => setStopLoss(event.target.value)} />
          </label>
          <label className="term-trade__field">
            <span>Take profit</span>
            <input inputMode="decimal" placeholder="optional" value={takeProfit} onChange={(event) => setTakeProfit(event.target.value)} />
          </label>
        </div>
      )}
      <div className="term-trade__leverage">
        <label className="term-trade__field">
          <span>Leverage on {market.symbol}</span>
          <select value={leverage} onChange={(event) => setLeverageChoice(Number(event.target.value))}>
            {LEVERAGE_CHOICES.map((choice) => (
              <option key={choice} value={choice}>
                {choice}x
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="button button--ghost" disabled={busy} onClick={applyLeverage}>
          Set
        </button>
      </div>

      {review ? (
        <div className="term-trade__review" role="alertdialog" aria-label="Confirm order">
          <p>{review.summary}</p>
          <p className="term-faint">Real money on your Lighter account. Fees and fills are Lighter&apos;s.</p>
          <div className="term-trade__actions">
            <button type="button" className={`button ${side === "buy" ? "term-trade__go-buy" : "term-trade__go-sell"}`} disabled={busy} onClick={send}>
              Confirm and send
            </button>
            <button type="button" className="button button--ghost" disabled={busy} onClick={() => setReview(null)}>
              Edit
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className={`button ${side === "buy" ? "term-trade__go-buy" : "term-trade__go-sell"}`} disabled={busy || !size} onClick={prepare}>
          Review {side === "buy" ? "buy" : "sell"}
        </button>
      )}
      {status && <p className={status.tone === "error" ? "term-trade__error" : status.tone === "busy" ? "term-muted term-loading" : "term-trade__ok"}>{status.text}</p>}
    </div>
  );
}

function AccountPanel({ session, market, lastPrice, refreshKey }: { session: LighterSession; market: TerminalMarket; lastPrice: number | null; refreshKey: number }) {
  const [account, setAccount] = useState<LighterAccount | null>(null);
  const [orders, setOrders] = useState<OpenOrder[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let stopped = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const [nextAccount, nextOrders] = await Promise.all([readAccount(session.accountIndex), readOpenOrders(session, market.lighterMarketId).catch(() => null)]);
        if (stopped) return;
        setAccount(nextAccount);
        if (nextOrders) setOrders(nextOrders);
        setProblem(null);
      } catch (cause) {
        if (!stopped) setProblem(cause instanceof Error ? cause.message : "Could not read your Lighter account.");
      }
    };
    void load();
    const timer = window.setInterval(load, 10_000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [session, market.lighterMarketId, refreshKey, tick]);

  const act = async (work: () => Promise<void>) => {
    if (!window.confirm("Send this to Lighter now? Real money.")) return;
    try {
      await work();
      setTimeout(() => setTick((value) => value + 1), 1500);
    } catch (cause) {
      setProblem(cause instanceof Error ? cause.message : "Lighter did not take it.");
    }
  };

  const close = (size: number, marketId: number) =>
    act(async () => {
      const rules = await readMarket(marketId);
      if (!rules) throw new Error("Lighter did not return this market.");
      const plan = planClose(size, rules, marketId === market.lighterMarketId && lastPrice ? lastPrice : rules.lastPrice);
      if (!plan.ok) throw new Error(plan.reason);
      await placeOrders(session, plan.orders);
    });

  const symbolOf = (marketId: number, fallback: string) => TERMINAL_MARKETS.find((entry) => entry.lighterMarketId === marketId)?.symbol ?? fallback;
  return (
    <div className="term-trade__account">
      <div className="term-trade__balance">
        <span>
          Account {session.accountIndex} <span className="term-faint">· key slot {session.apiKeyIndex}</span>
        </span>
        <b>{account ? usd(account.totalValue) : "…"}</b>
        <span className="term-faint">{account ? `${usd(account.available)} available` : ""}</span>
      </div>
      <div className="term-panel__title">Positions</div>
      {account?.positions.length ? (
        <ul className="term-trade__list">
          {account.positions.map((position) => (
            <li key={position.marketId}>
              <span>
                <b>{symbolOf(position.marketId, position.symbol)}</b> {position.size > 0 ? "Long" : "Short"} {Math.abs(position.size)}
              </span>
              <span className="term-faint">entry {position.avgEntryPrice}</span>
              <span className={position.unrealizedPnl >= 0 ? "gain" : "loss"}>{usd(position.unrealizedPnl)}</span>
              <button type="button" className="button button--ghost" onClick={() => close(position.size, position.marketId)}>
                Close
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="term-empty">{account ? "No open positions." : "Reading your account…"}</p>
      )}
      <div className="term-panel__title">Open orders on {market.symbol}</div>
      {orders.length ? (
        <ul className="term-trade__list">
          {orders.map((order) => (
            <li key={order.orderIndex}>
              <span>
                <b>{order.kind}</b> {order.side} {order.remainingBase || ""}
              </span>
              <span className="term-faint">{order.triggerPrice ? `trigger ${order.triggerPrice}` : `at ${order.price}`}</span>
              <span>{order.reduceOnly ? "reduce only" : ""}</span>
              <button type="button" className="button button--ghost" onClick={() => act(() => cancelOrder(session, order.marketId, order.orderIndex))}>
                Cancel
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="term-empty">No open orders.</p>
      )}
      {problem && <p className="term-trade__error">{problem}</p>}
    </div>
  );
}

/** The "Trade on your own Lighter account" card. */
export function TerminalTrade({ market, lastPrice, blocked }: { market: TerminalMarket; lastPrice: number | null; blocked: boolean }) {
  const session = useSession();
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setTimeout(() => setRefreshKey((value) => value + 1), 1500), []);

  return (
    <section className="term-panel term-trade" aria-labelledby="term-trade-title">
      <div className="term-trade__head">
        <h2 className="term-cta__title" id="term-trade-title">
          Trade on your Lighter account
        </h2>
        {session && (
          <button
            type="button"
            className="term-trade__link"
            onClick={() => {
              forgetSession();
              notifySession();
            }}
            title="Forget the key in this browser. Remove it from the account in Lighter's app."
          >
            Disconnect
          </button>
        )}
      </div>
      {!session ? (
        <Connect blocked={blocked} />
      ) : (
        <>
          <OrderForm session={session} market={market} lastPrice={lastPrice} onSent={refresh} />
          <AccountPanel session={session} market={market} lastPrice={lastPrice} refreshKey={refreshKey} />
          <p className="term-disclaimer">
            Real money on Lighter. Orders up to ${MAX_ORDER_USD.toLocaleString("en-US")} each from the terminal for now. Disconnect forgets the key here; remove it from your account in
            Lighter&apos;s app (key slot {session.apiKeyIndex}).
          </p>
        </>
      )}
    </section>
  );
}
