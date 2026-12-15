import { redirect } from "next/navigation";

import { DEFAULT_TERMINAL_MARKET } from "@/lib/terminal/markets";

/** /trade opens the terminal on its first market. */
export default function TradeIndex() {
  redirect(`/trade/${DEFAULT_TERMINAL_MARKET.symbol}`);
}
