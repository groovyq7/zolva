import { arbitrum, base, bsc, citrea, mainnet, monad, polygon } from "viem/chains";

import { ROBINHOOD_CHAIN } from "../chain";

// The same public endpoints for Privy authorizations, the source wallet and Spice Flow.
export const fundingChains = [
  ROBINHOOD_CHAIN,
  mainnet,
  bsc, polygon, monad, citrea, base, arbitrum,
  {
    id: 99901, name: "Elysium",
    nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
    rpcUrls: { default: { http: ["https://rpc.elysium.kinetiq.xyz"] } },
  },
] as const;
