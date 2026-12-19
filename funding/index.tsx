import { PrivyProvider } from "@privy-io/react-auth";
import { createRoot } from "react-dom/client";
import { isAddress } from "viem";

import { fundingChains } from "@/lib/live/funding-chains";
import { fundingOpeners } from "@/lib/live/funding-origins";
import SpiceFunding from "./SpiceFunding";
import "./styles.css";

// Only the signed-in Studio window supplies the recipient. No login credentials or URL parameters.
const studios = fundingOpeners(location.origin);
const root = createRoot(document.getElementById("checkout")!);
let channel: MessagePort | undefined;
const timeout = window.setTimeout(stopped, 12_000);
function stopped() {
  window.clearTimeout(timeout);
  window.removeEventListener("message", start);
  channel?.close();
  channel = undefined;
  root.render(<p>Reopen funding from your wallet in Agent Studio. If you already confirmed, check your balances before sending again.</p>);
}

function start(event: MessageEvent) {
  if (!studios.includes(event.origin) || event.source !== window.opener || !window.opener || event.ports.length !== 1) return;
  const { type, owner, targetUsd } = event.data ?? {};
  if (type !== "zolva-funding-v2" || !isAddress(owner) || BigInt(owner) <= 2n || !Number.isFinite(targetUsd) || targetUsd < 10) return;
  window.clearTimeout(timeout);
  window.removeEventListener("message", start);
  const port = event.ports[0];
  channel = port;
  port.onmessage = ({ data }) => { if (data === "closed") stopped(); };
  const valid = () => channel === port && !!window.opener && !window.opener.closed;
  root.render(
    <PrivyProvider appId="cmltzt02300i20cl8zqgzgho8" config={{
      loginMethods: ["wallet"], defaultChain: fundingChains[0], supportedChains: [...fundingChains],
      embeddedWallets: { ethereum: { createOnLogin: "off" } },
    }}>
      <SpiceFunding owner={owner} targetUsd={targetUsd} port={port} valid={valid} />
    </PrivyProvider>,
  );
}
window.addEventListener("message", start);
if (window.opener && studios.length) {
  for (const studio of studios) window.opener.postMessage("spice-funding-ready-v2", studio);
} else stopped();
