/**
 * Zolva Terminal v1, the browser side of manual trading on the user's own Lighter account. Everything here runs in
 * the user's browser and talks to Lighter directly: Zolva's server never sees the key, the signature or the order.
 *
 * - The signer is Lighter's own (lighter-go v1.0.12 web-wasm, served from /lighter/ after a sha256 check in
 *   scripts/fetch-lighter-signer.mjs). Each global returns a function that returns a Promise.
 * - The Lighter account belongs to the wallet the user logged in to Zolva with (the Privy wallet for email and
 *   Google logins). Enabling trading makes a fresh API key in a FREE key slot of that account and registers it with
 *   one message signed by that wallet (ChangePubKey). The key is kept in this browser only (localStorage, one entry
 *   per Zolva login); "Disconnect" forgets it here. Removing it from the account is done in Lighter's own app.
 * - Pure rules (slots, order plans, signer arguments) live in lib/terminal/lighter-trade.ts and are tested there.
 */
import { parseAccount, parseMarket, type LighterAccount, type LighterMarket } from "../live/lighter.ts";
import { CROSS_MARGIN, freeKeySlot, withdrawArgs, parseAccountFills, parseOpenOrders, parseOwnedAccounts, sendError, signingCall, TX, type LighterSubAccount, type OpenOrder, type OwnFill, type SignableOrder } from "./lighter-trade.ts";

/** Lighter RH mainnet's chain id for signatures (scripts/lighter-register-key.mjs). */
const CHAIN_ID = 466324;
/** One saved key per Zolva login address, so logging in as someone else never reuses another account's key. */
const storageKey = (address: string) => `zolva_lighter_key_v2:${address.toLowerCase()}`;
/** Lighter RH's API host; paths below carry their own /api/v1. */
const LIGHTER_HOST = "https://api.rh.lighter.xyz";

export type LighterSession = {
  /** The wallet that owns the account, lowercase. */
  address: string;
  accountIndex: number;
  apiKeyIndex: number;
  privateKey: string;
  publicKey: string;
};

type SignerResult = { error?: string; txInfo?: string; txHash?: string; prv?: string; pk?: string; body?: string; token?: string };
type Signer = Record<string, (...args: (string | number)[]) => () => Promise<SignerResult>>;
type Eip1193 = { request(args: { method: string; params?: unknown[] }): Promise<unknown> };

let signer: Promise<Signer> | null = null;
/** Clients created in this page's signer, by account and slot. */
const clients = new Set<string>();

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[data-src="${src}"]`)) return resolve();
    const script = document.createElement("script");
    script.src = src;
    script.dataset.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Lighter's signer."));
    document.head.appendChild(script);
  });
}

/** Loads Lighter's signer once per page (7.6 MB, only when the user connects or trades). */
export function loadSigner(): Promise<Signer> {
  signer ??= (async () => {
    await loadScript("/lighter/wasm_exec.js");
    const g = globalThis as unknown as { Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> } };
    const go = new g.Go();
    const { instance } = await WebAssembly.instantiateStreaming(fetch("/lighter/lighter-signer-web.wasm"), go.importObject);
    void go.run(instance);
    return globalThis as unknown as Signer;
  })().catch((error) => {
    signer = null;
    throw error;
  });
  return signer;
}

async function call(fn: string, ...args: (string | number)[]): Promise<SignerResult> {
  const g = await loadSigner();
  if (typeof g[fn] !== "function") throw new Error(`Lighter's signer has no ${fn}.`);
  const result = await g[fn](...args)();
  if (result?.error) throw new Error(`Signer: ${result.error}`);
  return result;
}

async function get<T = unknown>(path: string): Promise<T> {
  const response = await fetch(`${LIGHTER_HOST}${path}`);
  const body = (await response.json().catch(() => null)) as { code?: number; message?: string } | null;
  if (!body || (body.code !== undefined && body.code !== 200)) throw new Error(`Lighter: ${body?.message ?? response.status}`);
  return body as T;
}

async function sendTx(txType: number, txInfo: string): Promise<void> {
  const response = await fetch(`${LIGHTER_HOST}/api/v1/sendTx`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ tx_type: String(txType), tx_info: txInfo }).toString(),
  });
  const problem = sendError(await response.json().catch(() => ({ message: `HTTP ${response.status}` })));
  if (problem) throw new Error(problem);
}

async function nextNonce(accountIndex: number, apiKeyIndex: number): Promise<number> {
  const body = await get<{ nonce?: unknown }>(`/api/v1/nextNonce?account_index=${accountIndex}&api_key_index=${apiKeyIndex}`);
  const nonce = Number(body.nonce);
  if (!Number.isInteger(nonce) || nonce < 0) throw new Error("Lighter gave no nonce.");
  return nonce;
}

function wallet(): Eip1193 {
  const ethereum = (window as Window & { ethereum?: Eip1193 }).ethereum;
  if (!ethereum) throw new Error("No browser wallet found. Open Zolva in the browser that has the wallet of your Lighter account.");
  return ethereum;
}

/** The connected browser wallet's address, lowercase (asks the wallet to connect). */
export async function walletAddress(): Promise<string> {
  const [address] = (await wallet().request({ method: "eth_requestAccounts" })) as string[];
  if (!address) throw new Error("The wallet shared no address.");
  return address.toLowerCase();
}

/** The Lighter accounts (main and sub-accounts) this wallet owns. */
export async function ownedAccounts(address: string): Promise<LighterSubAccount[]> {
  try {
    return parseOwnedAccounts(await get(`/api/v1/accountsByL1Address?l1_address=${address}`));
  } catch {
    // Lighter answers an error when the wallet has no account yet.
    return [];
  }
}

/** Signs Lighter's registration message with the wallet that owns the account (personal_sign of the plain text). */
export type MessageSigner = (message: string) => Promise<string>;

/** A MessageSigner for a browser wallet (wallet logins): checks the wallet is on `address`. */
export function browserWalletSigner(address: string): MessageSigner {
  return async (message) => {
    const from = await walletAddress();
    if (from !== address.toLowerCase()) throw new Error(`Switch your wallet to ${address}, the wallet you logged in to Zolva with.`);
    const hex = `0x${Array.from(new TextEncoder().encode(message), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
    return String(await wallet().request({ method: "personal_sign", params: [hex, from] }));
  };
}

/**
 * Registers a new key for `accountIndex` in a free slot: Lighter's signer makes the key and the message, the owner's
 * wallet signs it (free, not a transaction), and the signed ChangePubKey goes to Lighter. Resolves once Lighter lists
 * the key.
 */
export async function connectAccount(address: string, accountIndex: number, signMessage: MessageSigner): Promise<LighterSession> {
  address = address.toLowerCase();
  const slot = freeKeySlot(await get(`/api/v1/apikeys?account_index=${accountIndex}&api_key_index=255`));
  if (slot === null) throw new Error("Every key slot on this Lighter account is in use. Remove a key in Lighter's app first.");
  const nonce = await nextNonce(accountIndex, slot);
  const seed = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const created = await call("_createClient", seed, CHAIN_ID, accountIndex, nonce, slot);
  if (!created.prv || !created.pk || !created.body) throw new Error("Lighter's signer made no key.");

  const signature = await signMessage(created.body);

  const tx = await call("_signChangePubKey", accountIndex, signature, nonce, slot);
  if (!tx.txInfo) throw new Error("Lighter's signer returned no transaction.");
  await sendTx(TX.changePubKey, tx.txInfo);
  clients.add(`${accountIndex}:${slot}`);

  const session: LighterSession = { address, accountIndex, apiKeyIndex: slot, privateKey: created.prv, publicKey: created.pk };
  const wanted = created.pk.replace(/^0x/, "").toLowerCase();
  for (let attempt = 0; attempt < 12; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const keys = await get<{ api_keys?: { public_key?: string }[] }>(`/api/v1/apikeys?account_index=${accountIndex}&api_key_index=${slot}`).catch(() => null);
    if (keys?.api_keys?.some((key) => String(key.public_key).replace(/^0x/, "").toLowerCase() === wanted)) {
      saveSession(session);
      return session;
    }
  }
  // Sent but not listed yet: keep it, the first order will show whether Lighter took it.
  saveSession(session);
  return session;
}

/** The raw saved entry for a login (React caches the parsed session by it). */
export function sessionRaw(address: string): string | null {
  try {
    return localStorage.getItem(storageKey(address));
  } catch {
    return null;
  }
}

export function loadSession(address: string): LighterSession | null {
  try {
    const raw = JSON.parse(sessionRaw(address) ?? "null") as LighterSession | null;
    const valid = raw && /^0x[0-9a-f]{40}$/.test(raw.address) && Number.isInteger(raw.accountIndex) && Number.isInteger(raw.apiKeyIndex) && raw.privateKey;
    return valid && raw.address === address.toLowerCase() ? raw : null;
  } catch {
    return null;
  }
}

function saveSession(session: LighterSession): void {
  localStorage.setItem(storageKey(session.address), JSON.stringify(session));
}

/** Forgets the key in this browser. The key stays registered on Lighter until removed in Lighter's app. */
export function forgetSession(address: string): void {
  localStorage.removeItem(storageKey(address));
}

async function ensureClient(session: LighterSession): Promise<void> {
  const id = `${session.accountIndex}:${session.apiKeyIndex}`;
  if (clients.has(id)) return;
  await call("_createClientByPrv", session.privateKey, CHAIN_ID, session.accountIndex, 0, session.apiKeyIndex);
  clients.add(id);
}

/** Signs and sends one entry (with its stop loss and take profit as a group, if any). */
export async function placeOrders(session: LighterSession, orders: SignableOrder[]): Promise<void> {
  await ensureClient(session);
  const nonce = await nextNonce(session.accountIndex, session.apiKeyIndex);
  const now = Date.now();
  const plan = signingCall(session.accountIndex, orders, nonce, now % 2 ** 47, now);
  const tx = await call(plan.fn, ...plan.args);
  if (!tx.txInfo) throw new Error("Lighter's signer returned no transaction.");
  await sendTx(plan.txType, tx.txInfo);
}

export async function cancelOrder(session: LighterSession, marketId: number, orderIndex: string): Promise<void> {
  await ensureClient(session);
  const nonce = await nextNonce(session.accountIndex, session.apiKeyIndex);
  const tx = await call("_signCancelOrder", session.accountIndex, marketId, orderIndex, nonce);
  if (!tx.txInfo) throw new Error("Lighter's signer returned no transaction.");
  await sendTx(TX.cancelOrder, tx.txInfo);
}

/** Sets the market's leverage (cross margin) on the account. */
export async function setLeverage(session: LighterSession, marketId: number, leverage: number): Promise<void> {
  await ensureClient(session);
  const nonce = await nextNonce(session.accountIndex, session.apiKeyIndex);
  const tx = await call("_signUpdateLeverage", session.accountIndex, marketId, Math.round(10000 / leverage), CROSS_MARGIN, nonce);
  if (!tx.txInfo) throw new Error("Lighter's signer returned no transaction.");
  await sendTx(TX.updateLeverage, tx.txInfo);
}

/**
 * Withdraws USDG (raw, 6 decimals) from the perps balance. Lighter only pays it to the account owner's own wallet;
 * it arrives on Robinhood Chain after Lighter's withdrawal delay (about 7 minutes on 2026-12-15).
 */
export async function withdrawUsdg(session: LighterSession, raw: bigint): Promise<void> {
  await ensureClient(session);
  const nonce = await nextNonce(session.accountIndex, session.apiKeyIndex);
  const tx = await call("_signWithdraw", ...withdrawArgs(session.accountIndex, raw, nonce));
  if (!tx.txInfo) throw new Error("Lighter's signer returned no transaction.");
  await sendTx(TX.withdraw, tx.txInfo);
}

/** The account's balance and open positions (public endpoint). */
export async function readAccount(accountIndex: number): Promise<LighterAccount | null> {
  return parseAccount(await get(`/api/v1/account?by=index&value=${accountIndex}`));
}

/** The account's newest fills on one market (public by account index, no auth token needed). */
export async function readAccountFills(accountIndex: number, marketId: number): Promise<OwnFill[]> {
  return parseAccountFills(await get(`/api/v1/trades?account_index=${accountIndex}&market_id=${marketId}&sort_by=timestamp&limit=100`), accountIndex);
}

/** The account's open orders on one market (needs an auth token signed by the key). */
export async function readOpenOrders(session: LighterSession, marketId: number): Promise<OpenOrder[]> {
  await ensureClient(session);
  const auth = await call("_createAuthToken", session.accountIndex, session.apiKeyIndex);
  if (!auth.token) return [];
  return parseOpenOrders(await get(`/api/v1/accountActiveOrders?account_index=${session.accountIndex}&market_id=${marketId}&auth=${encodeURIComponent(auth.token)}`));
}

/** Size and price rules of one market, read fresh before an order. */
export async function readMarket(marketId: number): Promise<LighterMarket | null> {
  return parseMarket(await get(`/api/v1/orderBookDetails?market_id=${marketId}`));
}
