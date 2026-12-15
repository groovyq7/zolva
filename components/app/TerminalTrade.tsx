"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { useAuth } from "@/components/ui/Providers";
import type { LighterAccount } from "@/lib/live/lighter";
import { formatPrice } from "@/lib/terminal/chart";
import {
  browserWalletSigner,
  cancelOrder,
  connectAccount,
  forgetSession,
  loadSession,
  ownedAccounts,
  placeOrders,
  readAccount,
  readMarket,
  readOpenOrders,
  sessionRaw,
  setLeverage,
  withdrawUsdg,
  type LighterSession,
  type MessageSigner,
} from "@/lib/terminal/lighter-browser";
import {
  depositCalls,
  LEVERAGE_CHOICES,
  LIGHTER_FUNDS,
  MAX_ORDER_USD,
  planClose,
  planTicket,
  usdgRaw,
  type LighterSubAccount,
  type OpenOrder,
  type OrderPlanResult,
  type OrderTicket,
} from "@/lib/terminal/lighter-trade";
import { TERMINAL_MARKETS, type TerminalMarket } from "@/lib/terminal/markets";
import { hasInjectedWallet, sendFromBrowserWallet, WalletError } from "@/lib/wallet-client";

/**
 * Zolva Terminal v1: manual orders on the user's own Lighter account. The account belongs to the wallet the user
 * logged in to Zolva with (the Privy wallet for email and Google logins), so there is no separate "connect" step:
 * log in, deposit USDG once (the first deposit creates the Lighter account), enable trading with one signed message,
 * trade. Orders are signed in this browser with Lighter's own signer and sent straight to Lighter
 * (lib/terminal/lighter-browser.ts); Zolva's server never sees the key or holds the money.
 */

export type LoginMethod = "privy" | "wallet" | null;

// The key lives in localStorage, one entry per login; React reads it through an external store so server and first
// render agree (null).
const sessionListeners = new Set<() => void>();
const sessionCache = new Map<string, { raw: string | null; value: LighterSession | null }>();
function sessionSnapshot(address: string): LighterSession | null {
  const raw = sessionRaw(address);
  const cached = sessionCache.get(address);
  if (cached && cached.raw === raw) return cached.value;
  const value = loadSession(address);
  sessionCache.set(address, { raw, value });
  return value;
}
const notifySession = () => sessionListeners.forEach((listener) => listener());
function useSession(address: string | null): LighterSession | null {
  return useSyncExternalStore(
    (listener) => {
      sessionListeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        sessionListeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    () => (address ? sessionSnapshot(address) : null),
    () => null,
  );
}

type Status = { tone: "ok" | "error" | "busy"; text: string } | null;

const usd = (value: number) => `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const numberOrUndefined = (text: string) => (text.trim() === "" ? undefined : Number(text));
const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;
const errorText = (cause: unknown, fallback: string) => (cause instanceof WalletError ? cause.message || "Closed in the wallet." : cause instanceof Error ? cause.message : fallback);
const statusClass = (status: NonNullable<Status>) => (status.tone === "error" ? "term-trade__error" : status.tone === "busy" ? "term-muted term-loading" : "term-trade__ok");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** How this login signs and sends: the Privy window for email and Google, the browser wallet for wallet logins. */
function useWalletActions(address: string, loginMethod: LoginMethod) {
  const { privy } = useAuth();
  const privyHandle = () => {
    const handle = privy();
    if (!handle) throw new Error("Zolva's wallet is still loading. Try again in a moment.");
    return handle;
  };
  const signMessage: MessageSigner = async (message) => {
    if (loginMethod !== "privy") return browserWalletSigner(address)(message);
    return privyHandle().signMessage(address, message, {
      title: "Enable trading on Lighter",
      description: "Adds a trading key for this browser to your Lighter account. Free, not a transaction. The key can trade, and can send money back to this wallet only.",
      buttonText: "Enable trading",
    });
  };
  const send = async (to: string, data: `0x${string}`): Promise<`0x${string}`> => {
    if (loginMethod === "privy") return privyHandle().sendTransaction(address, to, data);
    if (!hasInjectedWallet()) throw new Error("No wallet found in this browser. Open Zolva where your wallet is.");
    return sendFromBrowserWallet(to, data, "The wallet did not send the transaction.");
  };
  return { signMessage, send };
}

/** Waits for a Robinhood Chain transaction through /api/terminal/wallet (up to about 2 minutes). */
async function waitForTx(hash: string): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt++) {
    await pause(2000);
    const body = (await fetch(`/api/terminal/wallet?tx=${hash}`)
      .then((response) => response.json())
      .catch(() => null)) as { status?: string } | null;
    if (body?.status === "confirmed") return;
    if (body?.status === "failed") throw new Error("The transaction failed on chain.");
  }
  throw new Error("The transaction has not confirmed yet. Check your wallet, then reload.");
}

/** A typed USDG amount: raw units and dollars, or why it cannot be used. */
function readAmount(text: string, max: number | null, overMax: string): { raw: bigint | null; value: number; problem: string | null } {
  const raw = usdgRaw(text);
  const value = raw === null ? 0 : Number(raw) / 10 ** LIGHTER_FUNDS.decimals;
  let problem: string | null = null;
  if (text.trim() === "") problem = null;
  else if (raw === null) problem = "Type an amount in dollars.";
  else if (value < LIGHTER_FUNDS.minUsd) problem = `Lighter takes at least $${LIGHTER_FUNDS.minUsd}.`;
  else if (max !== null && value > max) problem = overMax;
  return { raw, value, problem };
}

/** Moves USDG from the login wallet to its Lighter account: approve exactly the amount, then deposit. */
function Deposit({ address, loginMethod, first, onDone }: { address: string; loginMethod: LoginMethod; first: boolean; onDone: () => void }) {
  const { send } = useWalletActions(address, loginMethod);
  const [funds, setFunds] = useState<{ usdg: number | null; eth: number | null } | null>(null);
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let stopped = false;
    fetch("/api/terminal/wallet")
      .then((response) => (response.ok ? (response.json() as Promise<{ usdg: string | null; ethWei: string | null }>) : null))
      .then((body) => {
        if (stopped || !body) return;
        setFunds({
          usdg: body.usdg === null ? null : Number(body.usdg) / 10 ** LIGHTER_FUNDS.decimals,
          eth: body.ethWei === null ? null : Number(body.ethWei) / 1e18,
        });
      })
      .catch(() => undefined);
    return () => {
      stopped = true;
    };
  }, [reload]);

  const { raw, problem } = readAmount(amount, funds?.usdg ?? null, "More than the USDG in your wallet.");
  const busy = status?.tone === "busy";

  const deposit = async () => {
    if (raw === null || problem) return;
    const calls = depositCalls(address, raw);
    try {
      setStatus({ tone: "busy", text: "1 of 2: approve USDG for Lighter in your wallet…" });
      await waitForTx(await send(calls.approve.to, calls.approve.data));
      setStatus({ tone: "busy", text: "2 of 2: deposit to Lighter in your wallet…" });
      await waitForTx(await send(calls.deposit.to, calls.deposit.data));
      setStatus({ tone: "ok", text: first ? "Deposited. Lighter opens your account, usually within a few minutes." : "Deposited. It shows on Lighter within a few minutes." });
      setAmount("");
      setReload((value) => value + 1);
      onDone();
    } catch (cause) {
      setStatus({ tone: "error", text: errorText(cause, "The deposit did not go through.") });
    }
  };

  return (
    <div className="term-trade__funds">
      <p className="term-muted">
        {first ? "Your Lighter account opens with your first deposit. " : ""}
        Deposit USDG from your Zolva wallet <span className="term-faint">({shortAddress(address)})</span> on Robinhood Chain.
      </p>
      <div className="term-trade__balance-line term-faint">
        <span>In your wallet: {funds === null || funds.usdg === null ? "…" : usd(funds.usdg)} USDG</span>
        {funds?.eth === 0 && <span className="term-trade__error">No ETH for gas</span>}
      </div>
      <div className="term-trade__leverage">
        <label className="term-trade__field">
          <span>Amount (USDG)</span>
          <input inputMode="decimal" placeholder={`min ${LIGHTER_FUNDS.minUsd}`} value={amount} onChange={(event) => setAmount(event.target.value)} />
        </label>
        <button type="button" className="button button--primary" disabled={busy || raw === null || problem !== null} onClick={deposit}>
          Deposit
        </button>
      </div>
      {problem && <p className="term-trade__error">{problem}</p>}
      {status && <p className={statusClass(status)}>{status.text}</p>}
    </div>
  );
}

/** Sends USDG from the Lighter account back to the login wallet (the only place Lighter pays a key's withdrawal). */
function Withdraw({ session, available, onDone }: { session: LighterSession; available: number | null; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const { raw, value, problem } = readAmount(amount, available, "More than your available balance.");
  const busy = status?.tone === "busy";

  const withdraw = async () => {
    if (raw === null || problem) return;
    if (!window.confirm(`Withdraw ${usd(value)} USDG from Lighter to ${session.address}?`)) return;
    setStatus({ tone: "busy", text: "Signing in this browser and sending to Lighter…" });
    try {
      await withdrawUsdg(session, raw);
      setAmount("");
      setStatus({ tone: "ok", text: "Sent. Lighter pays it to your wallet on Robinhood Chain in about 7 minutes." });
      onDone();
    } catch (cause) {
      setStatus({ tone: "error", text: errorText(cause, "Lighter did not take the withdrawal.") });
    }
  };

  return (
    <div className="term-trade__funds">
      <p className="term-muted">
        Back to your Zolva wallet <span className="term-faint">({shortAddress(session.address)})</span>. Lighter only pays a withdrawal to the account&apos;s own wallet.
      </p>
      <div className="term-trade__leverage">
        <label className="term-trade__field">
          <span>Amount (USDG){available !== null ? ` · ${usd(available)} available` : ""}</span>
          <input inputMode="decimal" placeholder={`min ${LIGHTER_FUNDS.minUsd}`} value={amount} onChange={(event) => setAmount(event.target.value)} />
        </label>
        <button type="button" className="button button--ghost" disabled={busy || raw === null || problem !== null} onClick={withdraw}>
          Withdraw
        </button>
      </div>
      {problem && <p className="term-trade__error">{problem}</p>}
      {status && <p className={statusClass(status)}>{status.text}</p>}
    </div>
  );
}

/** Logged in, no key in this browser yet: find the Lighter account, open it with a deposit if needed, enable trading. */
function Setup({ address, loginMethod }: { address: string; loginMethod: LoginMethod }) {
  const { signMessage } = useWalletActions(address, loginMethod);
  const [accounts, setAccounts] = useState<LighterSubAccount[] | null>(null);
  const [deposited, setDeposited] = useState(0);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Looks for the account; after a first deposit keeps looking every 10 seconds until Lighter has opened it.
  useEffect(() => {
    let stopped = false;
    let timer: number | undefined;
    const look = async () => {
      const found = await ownedAccounts(address);
      if (stopped) return;
      setAccounts(found);
      if (found.length && timer) window.clearInterval(timer);
    };
    void look();
    if (deposited > 0) timer = window.setInterval(() => void look(), 10_000);
    return () => {
      stopped = true;
      if (timer) window.clearInterval(timer);
    };
  }, [address, deposited]);

  if (accounts === null) return <p className="term-muted term-loading">Looking for your Lighter account…</p>;
  if (!accounts.length) {
    return (
      <>
        <Deposit address={address} loginMethod={loginMethod} first onDone={() => setDeposited((value) => value + 1)} />
        {deposited > 0 && <p className="term-muted term-loading">Waiting for Lighter to open your account…</p>}
      </>
    );
  }

  // The main account comes first; sub-accounts are for later.
  const account = accounts[0];
  const enable = async () => {
    setError(null);
    setBusy(true);
    try {
      await connectAccount(address, account.index, signMessage);
      notifySession();
    } catch (cause) {
      setError(errorText(cause, "Could not enable trading."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="term-trade__connect">
      <p>
        Your Lighter account {account.index} <span className="term-faint">· {usd(account.collateral)}</span> is ready. Enable trading once on this browser: your wallet signs one free message
        that adds a trading key to the account. Orders go from your browser straight to Lighter; Zolva never sees the key or holds your money.
      </p>
      <ul className="term-trade__risks">
        <li>Real money. Perps can lose more than you expect quickly, especially with leverage.</li>
        <li>Zolva&apos;s agents and signals are not advice. Past results do not predict future results.</li>
        <li>The key stays in this browser. Anyone with this device can trade your account; disconnect on shared devices.</li>
      </ul>
      <label className="term-trade__check">
        <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} /> I understand and trade at my own risk.
      </label>
      <button type="button" className="button button--primary term-cta__button" disabled={!agreed || busy} onClick={enable}>
        Enable trading
      </button>
      {busy && <p className="term-muted term-loading">Confirm in the wallet window, then Lighter adds the key (a few seconds)…</p>}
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
  const [status, setStatus] = useState<Status>(null);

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
      setStatus({ tone: "error", text: errorText(cause, "Could not prepare the order.") });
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
      setStatus({ tone: "error", text: errorText(cause, "Lighter did not take the order.") });
    }
  };

  const applyLeverage = async () => {
    setStatus({ tone: "busy", text: `Setting ${leverage}x on ${market.symbol}…` });
    try {
      await setLeverage(session, market.lighterMarketId, leverage);
      setStatus({ tone: "ok", text: `${market.symbol} leverage set to ${leverage}x (cross margin).` });
    } catch (cause) {
      setStatus({ tone: "error", text: errorText(cause, "Could not set leverage.") });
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
      {status && <p className={statusClass(status)}>{status.text}</p>}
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
        if (!stopped) setProblem(errorText(cause, "Could not read your Lighter account."));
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
      setProblem(errorText(cause, "Lighter did not take it."));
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

/** Deposit and Withdraw, folded away until asked for. */
function Funds({ session, loginMethod, onChange }: { session: LighterSession; loginMethod: LoginMethod; onChange: () => void }) {
  const [open, setOpen] = useState<"deposit" | "withdraw" | null>(null);
  const [available, setAvailable] = useState<number | null>(null);
  useEffect(() => {
    if (open !== "withdraw") return;
    let stopped = false;
    readAccount(session.accountIndex)
      .then((account) => {
        if (!stopped) setAvailable(account?.available ?? null);
      })
      .catch(() => undefined);
    return () => {
      stopped = true;
    };
  }, [open, session.accountIndex]);
  const toggle = (which: "deposit" | "withdraw") => setOpen((current) => (current === which ? null : which));
  return (
    <div className="term-trade__funds-box">
      <div className="term-trade__seg term-trade__seg--small" role="group" aria-label="Funds">
        <button type="button" aria-pressed={open === "deposit"} onClick={() => toggle("deposit")}>
          Deposit
        </button>
        <button type="button" aria-pressed={open === "withdraw"} onClick={() => toggle("withdraw")}>
          Withdraw
        </button>
      </div>
      {open === "deposit" && <Deposit address={session.address} loginMethod={loginMethod} first={false} onDone={onChange} />}
      {open === "withdraw" && <Withdraw session={session} available={available} onDone={onChange} />}
    </div>
  );
}

/** The "Trade on your Lighter account" card: log in to Zolva, deposit, enable once, trade. */
export function TerminalTrade({ market, lastPrice, blocked, loginMethod }: { market: TerminalMarket; lastPrice: number | null; blocked: boolean; loginMethod: LoginMethod }) {
  const { address, openLogin } = useAuth();
  const session = useSession(address);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setTimeout(() => setRefreshKey((value) => value + 1), 1500), []);

  let body;
  if (blocked) body = <p className="term-muted">Trading on Lighter is not available in your country. The chart, the agents and paper trading stay open.</p>;
  else if (!address)
    body = (
      <div className="term-trade__connect">
        <p>Log in to Zolva to trade {market.symbol} with real money on your own Lighter account. Email or Google gives you a wallet; no extension needed.</p>
        <button type="button" className="button button--primary term-cta__button" onClick={() => openLogin(undefined, { source: "terminal_trade" })}>
          Log in to trade
        </button>
      </div>
    );
  else if (!session) body = <Setup address={address} loginMethod={loginMethod} />;
  else
    body = (
      <>
        <OrderForm session={session} market={market} lastPrice={lastPrice} onSent={refresh} />
        <AccountPanel session={session} market={market} lastPrice={lastPrice} refreshKey={refreshKey} />
        <Funds session={session} loginMethod={loginMethod} onChange={refresh} />
        <p className="term-disclaimer">
          Real money on Lighter. Orders up to ${MAX_ORDER_USD.toLocaleString("en-US")} each from the terminal for now. Disconnect forgets the key here; remove it from your account in
          Lighter&apos;s app (key slot {session.apiKeyIndex}).
        </p>
      </>
    );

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
              forgetSession(session.address);
              notifySession();
            }}
            title="Forget the key in this browser. Remove it from the account in Lighter's app."
          >
            Disconnect
          </button>
        )}
      </div>
      {body}
    </section>
  );
}
