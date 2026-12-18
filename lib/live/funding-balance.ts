import { createPublicClient, erc20Abi, http, type Address } from "viem";

import { ROBINHOOD_CHAIN } from "../chain";
import { USDG } from "./contracts";

// One public chain snapshot. A failed read must never be treated as a zero balance.
export async function fundingBalance(owner: Address) {
  const chain = createPublicClient({ chain: ROBINHOOD_CHAIN, transport: http(undefined, { retryCount: 1, timeout: 10_000 }) });
  if (await chain.getChainId() !== ROBINHOOD_CHAIN.id) throw new Error("Check the Robinhood Chain connection.");
  const blockNumber = await chain.getBlockNumber();
  const [usdg, eth] = await Promise.all([
    chain.readContract({ address: USDG, abi: erc20Abi, functionName: "balanceOf", args: [owner], blockNumber }),
    chain.getBalance({ address: owner, blockNumber }),
  ]);
  return { usdg, eth };
}
