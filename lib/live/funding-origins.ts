// The checkout and the Studio session must never share an origin.
// Local test origins are paired only with each other.
const studioOrigins = ["https://zolvaagent.app", "https://www.zolvaagent.app"];
const localStudio = "http://localhost:48766";
const localCheckout = "http://127.0.0.1:3000";

export function fundingOpeners(checkout: string) {
  if (checkout === localCheckout) return [localStudio];
  // A dedicated Spicenet HTTPS host. Reject URLs containing paths, ports or credentials.
  if (!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.spicenet\.io$/.test(checkout)) return [];
  return studioOrigins;
}

export function fundingOrigin(configured: string | undefined, studio: string) {
  return configured && fundingOpeners(configured).includes(studio) ? configured : null;
}
