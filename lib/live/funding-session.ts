import { configuredFundingOrigin } from "./funding-origins";

// Everything in this file runs only when Zolva has opted in to Spice Flow funding
// (NEXT_PUBLIC_SPICE_FUNDING_ORIGIN). With funding off it writes no cookie and
// never blocks a launch, so login, logout and Studio behave as before.
//
// A public revision can only invalidate an old Studio view. It carries no
// identity or credentials. The recipient still comes from the signed session.
export const studioRevision = "zolva_studio_revision";
let revisionUnavailable = false;

export const fundingEnabled = () => !!configuredFundingOrigin();

function writeRevision(value: string, lifetime: number) {
  try {
    document.cookie = `${studioRevision}=${value}; Path=/studio; Max-Age=${lifetime}; SameSite=Lax; Secure`;
  } catch {
    // Login may continue, but this view can no longer verify a live confirmation.
    revisionUnavailable = true;
  }
}

function readRevision() {
  try {
    const field = document.cookie.split(/;\s*/).find(item => item.startsWith(studioRevision + "="));
    return field?.slice(studioRevision.length + 1);
  } catch {
    return undefined;
  }
}

/** Rotates the revision so every open Studio view rechecks the wallet (live agent resumed, launched, signer removed). */
export function invalidateFunding() {
  if (fundingEnabled()) writeRevision(crypto.randomUUID(), 604800);
}

/**
 * Wraps a login or logout request. A tab can miss a login change before
 * hydration, so old Studio views are invalidated while the request runs. Call the
 * returned function with whether the session really changed: a failed request
 * restores the old revision instead of rotating it.
 */
export function beginSessionChange(): (changed: boolean) => void {
  if (!fundingEnabled()) return () => {};
  const previous = readRevision();
  writeRevision("changing", 120);
  return (changed) => {
    if (changed) writeRevision(crypto.randomUUID(), 604800);
    else if (previous && previous !== "changing") writeRevision(previous, 604800);
    else writeRevision("", 0);
  };
}

function revisionChanged(fields: string[], revision?: string) {
  const revisions = fields.filter(field => field.startsWith(studioRevision + "="));
  return revision === "changing" ||
    (revision === undefined ? revisions.length !== 0 : revisions.length !== 1 || revisions[0] !== studioRevision + "=" + revision);
}

// With funding on, a live launch needs the same Studio session the page was
// rendered for. With funding off, nothing here can block a launch.
export function studioSessionChanged(revision?: string) {
  if (!fundingEnabled()) return false;
  try {
    return revisionUnavailable || revisionChanged(document.cookie.split(/;\s*/), revision);
  } catch {
    return true;
  }
}

export function currentFundingSession(revision?: string) {
  if (!fundingEnabled()) return false;
  try {
    const fields = document.cookie.split(/;\s*/);
    // The display cookie expires with the login. It can veto checkout but
    // cannot establish identity or application status.
    return !revisionUnavailable && fields.includes("zolva_login=privy") && !revisionChanged(fields, revision);
  } catch {
    return false;
  }
}
