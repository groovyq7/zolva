import { NextResponse, type NextRequest } from "next/server";
import { erc20Abi, type Hex } from "viem";

import { getSessionAddress } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { createChainClient } from "@/lib/prices/onchain";
import { LIGHTER_FUNDS } from "@/lib/terminal/lighter-trade";

export const dynamic = "force-dynamic";

/**
 * Terminal deposits (components/app/TerminalTrade.tsx). Logged in only; reads the chain, never the database.
 * GET: the login wallet's USDG (raw, 6 decimals) and ETH for gas (wei) on Robinhood Chain.
 * GET ?tx=0x…: whether that transaction confirmed, so the card can wait for the approval and the deposit.
 */
export async function GET(request: NextRequest) {
  const owner = await getSessionAddress();
  if (!owner) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  const chain = createChainClient(env.robinhoodRpcUrl);
  const tx = request.nextUrl.searchParams.get("tx");
  if (tx !== null) {
    if (!/^0x[0-9a-fA-F]{64}$/.test(tx)) return NextResponse.json({ error: "Not a transaction hash." }, { status: 400 });
    try {
      const receipt = await chain.getTransactionReceipt({ hash: tx as Hex });
      return NextResponse.json({ status: receipt.status === "success" ? "confirmed" : "failed" });
    } catch {
      // Not mined yet (viem throws TransactionReceiptNotFoundError).
      return NextResponse.json({ status: "pending" });
    }
  }
  const [usdg, ethWei] = await Promise.all([
    chain.readContract({ address: LIGHTER_FUNDS.usdg, abi: erc20Abi, functionName: "balanceOf", args: [owner as Hex] }).catch(() => null),
    chain.getBalance({ address: owner as Hex }).catch(() => null),
  ]);
  return NextResponse.json({ address: owner, usdg: usdg?.toString() ?? null, ethWei: ethWei?.toString() ?? null });
}
