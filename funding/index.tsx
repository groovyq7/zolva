import { PrivyProvider } from "@privy-io/react-auth";
import { createRoot } from "react-dom/client";
import { isAddress, zeroAddress } from "viem";

import { fundingChains } from "@/lib/live/funding-chains";
import { fundingOpeners } from "@/lib/live/funding-origins";
import SpiceFunding from "./SpiceFunding";
import "./styles.css";

// Only the authenticated Studio window may provide the recipient. No URL parameters.
const studios = fundingOpeners(location.origin);
const root = createRoot(document.getElementById("checkout")!);
function stopped() {
  window.removeEventListener("message", start);
  root.render(<p>Open funding again from your approved wallet in Agent Studio.</p>);
}
const timeout = window.setTimeout(stopped, 12_000);
function start(event: MessageEvent) {
  if (!studios.includes(event.origin) || event.source !== window.opener || !window.opener || event.ports.length !== 1) return;
  const { type, owner, targetUsd } = event.data ?? {};
  if (type !== "zolva-funding" || !isAddress(owner) || owner === zeroAddress || !Number.isFinite(targetUsd) || targetUsd < 10) return;
  window.clearTimeout(timeout);
  window.removeEventListener("message", start);
  const port = event.ports[0];
  port.onmessage = ({ data }) => { if (data === "closed") stopped(); };
  root.render(
    <PrivyProvider appId="cmltzt02300i20cl8zqgzgho8" config={{
      loginMethods: ["email", "wallet"], defaultChain: fundingChains[0], supportedChains: [...fundingChains],
      embeddedWallets: { ethereum: { createOnLogin: "all-users" } },
    }}>
      <SpiceFunding owner={owner} targetUsd={targetUsd} port={port} />
    </PrivyProvider>,
  );
}
window.addEventListener("message", start);
if (window.opener && studios.length) {
  for (const studio of studios) window.opener.postMessage("spice-ready", studio);
} else stopped();
