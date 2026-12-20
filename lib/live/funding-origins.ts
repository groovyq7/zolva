// The checkout and the Studio session must never share an origin.
// Local test origins are paired only with each other.
const checkoutOrigin = "https://zolva.spicenet.io";
const studioOrigins = ["https://zolvaagent.app", "https://www.zolvaagent.app"];
const localStudio = "http://localhost:48766";
const localCheckout = "http://127.0.0.1:3000";

export function fundingOpeners(checkout: string) {
  if (checkout === localCheckout) return [localStudio];
  // Only the dedicated checkout may receive the wallet address.
  return checkout === checkoutOrigin ? studioOrigins : [];
}

export function fundingOrigin(configured: string | undefined, studio: string) {
  return configured && fundingOpeners(configured).includes(studio) ? configured : null;
}

// Production needs no partner setting. An explicit empty value remains a local opt-out.
export function configuredFundingOrigin() {
  return process.env.NEXT_PUBLIC_SPICE_FUNDING_ORIGIN ?? checkoutOrigin;
}

// Only a public boolean comes from Spicenet. It can never select the checkout,
// a wallet, a token, an amount or a transaction.
export async function fundingAvailable(checkout: string) {
  if (checkout === localCheckout) return true;
  if (checkout !== checkoutOrigin) return false;
  try {
    const response = await fetch(checkoutOrigin + "/funding.json", {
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
