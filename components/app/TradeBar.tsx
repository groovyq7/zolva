"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/ui/Providers";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { shortAddress } from "@/lib/format";

/** The terminal's own top bar: brand, a few ways back into Zolva, theme, and the Zolva login. */
export function TradeBar() {
  const router = useRouter();
  const { address, openLogin } = useAuth();
  return (
    <header className="trade-bar">
      <Link className="brand" href="/trade">
        <img className="brand__mark" src="/img/brand/zolva-mark-small.png" alt="" width={28} height={28} />
        Zolva <span className="trade-bar__product">Terminal</span>
      </Link>
      <nav className="trade-bar__links" aria-label="Zolva">
        <Link href="/agents">Agents</Link>
        <Link href="/studio">Studio</Link>
        <Link href="/app">Dashboard</Link>
      </nav>
      <span className="trade-bar__actions">
        <ThemeToggle />
        {address ? (
          <Link className="button button--ghost button--small" href="/settings" aria-label="Your Zolva account">
            {shortAddress(address)}
          </Link>
        ) : (
          <button className="button button--primary button--small" type="button" onClick={() => openLogin(() => router.refresh(), { source: "terminal_bar" })}>
            Log in
          </button>
        )}
      </span>
    </header>
  );
}
