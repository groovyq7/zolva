// The checkout and the Studio session must never share an origin.
// Zolva hosts the checkout itself, built from a reviewed commit (funding/README.md).
// Local test origins are paired only with each other.
export const checkoutOrigin = "https://fund.zolvaagent.app";
const studioOrigins = ["https://zolvaagent.app", "https://www.zolvaagent.app"];
const localStudio = "http://localhost:48766";
const localCheckout = "http://127.0.0.1:3000";
// Spicenet's public pause switch. It can only turn new deposits off, never pick
// the checkout, a wallet, a token, an amount or a transaction.
export const spicenetSwitch = "https://zolva.spicenet.io/funding.json";

export function fundingOpeners(checkout: string) {
  if (checkout === localCheckout) return [localStudio];
  // Only the dedicated checkout may receive the wallet address.
  return checkout === checkoutOrigin ? studioOrigins : [];
}

export function fundingOrigin(configured: string | undefined | null, studio: string) {
  return configured && fundingOpeners(configured).includes(studio) ? configured : null;
}

// Off unless Zolva sets NEXT_PUBLIC_SPICE_FUNDING_ORIGIN at build time (opt-in).
// With it unset, Studio, login and launch behave exactly as without funding.
export function configuredFundingOrigin(): string | null {
  return process.env.NEXT_PUBLIC_SPICE_FUNDING_ORIGIN || null;
}

// New deposits need Zolva's opt-in above and Spicenet's switch to say enabled.
export async function fundingAvailable(checkout: string) {
  if (checkout === localCheckout) return true;
  if (checkout !== checkoutOrigin) return false;
  try {
    const response = await fetch(spicenetSwitch, {
      credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
      redirect: "error", signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok || response.headers.get("content-type")?.split(";")[0].trim() !== "application/json") return false;
    const config: unknown = await response.json();
    return config !== null && typeof config === "object" && "enabled" in config && config.enabled === true;
  } catch {
    return false;
  }
}
