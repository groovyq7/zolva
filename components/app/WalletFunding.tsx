"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { isAddress } from "viem";

import { fundingBalance } from "@/lib/live/funding-balance";
import { currentFundingSession } from "@/lib/live/funding-session";
import { fundingOrigin } from "@/lib/live/funding-origins";

type Props = {
  owner: string;
  revision?: string;
  targetUsd: number;
  onDelivered: (usdg: bigint, eth: bigint) => void;
};

export function WalletFunding({ owner, revision, targetUsd, onDelivered }: Props) {
  const checkout = fundingOrigin(process.env.NEXT_PUBLIC_SPICE_FUNDING_ORIGIN, typeof window === "undefined" ? "" : window.location.origin);
  const [session, setSession] = useState<{ popup: Window; initialTarget: number } | null>(null);
  const popup = session?.popup;
  const initialTarget = session?.initialTarget;
  const [notice, setNotice] = useState("");
  const delivered = useEffectEvent(onDelivered);

  useEffect(() => {
    if (!popup || !checkout || !isAddress(owner)) return;
    const recipient = owner;
    const valid = () => currentFundingSession(revision);
    const stop = () => {
      setSession(null);
      setNotice("Your session changed. Reload Studio to check your wallet.");
    };
    let active = true;
    let port: MessagePort | undefined;
    function receive(event: MessageEvent) {
      if (event.source !== popup || event.origin !== checkout || event.data !== "spice-funding-ready-v2") return;
      if (!valid()) return stop();
      port?.close();
      const { port1, port2 } = new MessageChannel();
      port = port1;
      port1.onmessage = async ({ data, ports }) => {
        if (!active || port !== port1 || popup?.closed || data?.owner !== recipient || ports.length !== 1) return;
        if (!valid()) {
          ports[0].postMessage(false);
          return stop();
        }
        if (data.type === "review") ports[0].postMessage(true);
        if (data.type !== "delivered" && data.type !== "sync") return;
        // The checkout can request a refresh, never supply a balance or start an agent.
        try {
          const { usdg, eth } = await fundingBalance(recipient);
          if (!active || port !== port1) return;
          if (!valid()) return stop();
          delivered(usdg, eth);
          ports[0].postMessage({ usdg, eth });
          if (data.type === "delivered") setNotice("Wallet balances refreshed.");
        } catch {
          ports[0].postMessage(false);
          setNotice("Could not verify delivery. Check your balances before funding again.");
        }
      };
      popup?.postMessage({ type: "zolva-funding-v2", owner: recipient, targetUsd: initialTarget }, checkout!, [port2]);
    }
    window.addEventListener("message", receive);
    const check = window.setInterval(() => {
      if (!valid()) return stop();
      if (popup.closed) { setSession(null); setNotice(""); }
    }, 1000);
    return () => {
      active = false;
      window.clearInterval(check);
      window.removeEventListener("message", receive);
      port?.postMessage("closed");
      port?.close();
    };
  }, [popup, owner, initialTarget, checkout, revision]);

  if (!checkout || !isAddress(owner) || typeof BroadcastChannel === "undefined") return null;
  if (!currentFundingSession(revision)) return <span role="status">Reload Studio to check your wallet before funding.</span>;
  const open = () => {
    if (!currentFundingSession(revision)) return setNotice("Reload Studio to check your wallet before funding.");
    if (popup && !popup.closed) return popup.focus();
    const next = window.open(checkout, "_blank", "popup,width=490,height=780");
    setSession(next ? { popup: next, initialTarget: targetUsd } : null);
    setNotice(next ? "Review the fees and confirm in Spice Flow." : "Allow pop-ups to open Spice Flow.");
  };
  return (
    <>
      <button type="button" className="button button--ghost" onClick={open}>{popup ? "View funding" : "Fund with Spice Flow"}</button>
      {notice && <span className="muted" role="status">{notice}</span>}
    </>
  );
}
