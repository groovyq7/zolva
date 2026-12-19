// The checkout and the Studio session must never share an origin.
// Local test origins are paired only with each other.
const studioOrigins = ["https://zolvaagent.app", "https://www.zolvaagent.app"];
const localStudio = "http://localhost:48766";
const localCheckout = "http://127.0.0.1:3000";

export function fundingOpeners(checkout: string) {
  if (checkout === localCheckout) return [localStudio];
  // Only the dedicated checkout may receive the wallet address.
  return checkout === "https://zolva.spicenet.io" ? studioOrigins : [];
}

export function fundingOrigin(configured: string | undefined, studio: string) {
  return configured && fundingOpeners(configured).includes(studio) ? configured : null;
}
