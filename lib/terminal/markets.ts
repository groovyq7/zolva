/**
 * The markets of Zolva Terminal v0 (docs/trading-terminal-plan.md, section 3): the 6 Lighter perps of the Vol Trend
 * portfolio. A market is identified by its Lighter market id, never by a symbol: the symbol only names the URL and
 * the label. `tokenAddress` is the app's own id for the perp in the tokens table ("lighter:<market id>", set by the
 * perps migration), so agent rows and trades are matched by that id too.
 *
 * Pure, so the client chart and the server panel share it.
 */

export type TerminalMarket = {
  /** URL segment and label, e.g. BTC-PERP. */
  symbol: string;
  /** Plain name shown under the symbol. */
  name: string;
  /** Lighter's market id on Robinhood Chain (api.rh.lighter.xyz). */
  lighterMarketId: number;
  /** The tokens table address of this perp ("lighter:<market id>"). */
  tokenAddress: string;
  /** Digits to show prices with (Lighter's own price_decimals). */
  priceDecimals: number;
};

const market = (symbol: string, name: string, lighterMarketId: number, priceDecimals: number): TerminalMarket => ({
  symbol,
  name,
  lighterMarketId,
  tokenAddress: `lighter:${lighterMarketId}`,
  priceDecimals,
});

/** In the Vol Trend portfolio's order (lib/agents/house.ts). */
export const TERMINAL_MARKETS: readonly TerminalMarket[] = [
  market("BTC-PERP", "Bitcoin", 1, 1),
  market("ETH-PERP", "Ether", 0, 2),
  market("SOL-PERP", "Solana", 3, 3),
  market("XRP-PERP", "XRP", 6, 4),
  market("NEAR-PERP", "NEAR", 7, 4),
  market("ZEC-PERP", "Zcash", 4, 2),
];

export const DEFAULT_TERMINAL_MARKET = TERMINAL_MARKETS[0];

/**
 * Proof page of the Vol Trend signal's source, the paper twin of Vol Trend Portfolio 2x (SIGNAL_SOURCE_AGENT_ID in
 * lib/public-api/signals.ts, which the client bundle does not import; panel.test.ts checks they match).
 */
export const VOL_TREND_PROOF_PATH = "/agents/5ae87c74-4d8e-4f6d-86ab-25bdde995dea/proof";

/** The market for a URL segment (case-insensitive), or null for anything else. */
export function terminalMarketOf(segment: string): TerminalMarket | null {
  const wanted = decodeURIComponent(segment).toUpperCase();
  return TERMINAL_MARKETS.find((entry) => entry.symbol === wanted) ?? null;
}

/** The market behind a tokens table address, or null when it is not a terminal market. */
export function terminalMarketByAddress(address: string): TerminalMarket | null {
  return TERMINAL_MARKETS.find((entry) => entry.tokenAddress === address) ?? null;
}
