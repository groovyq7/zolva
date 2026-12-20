import { arbitrum, base, bsc, citrea, mainnet, monad, polygon } from "viem/chains";

import { ROBINHOOD_CHAIN } from "../lib/chain";

// The same public endpoints for Privy authorizations, the source wallet and Spice Flow.
export const fundingChains = [
  ROBINHOOD_CHAIN,
  mainnet,
  bsc, polygon, monad, citrea, base, arbitrum,
] as const;
