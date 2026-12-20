import { configuredFundingOrigin } from "./funding-origins";

// A public revision can only invalidate an old Studio view. It carries no
// identity or credentials. The recipient still comes from the signed session.
export const studioRevision = "zolva_studio_revision";
let revisionUnavailable = false;

export function invalidateFunding(changing = false) {
  if (configuredFundingOrigin()) invalidateStudioSession(changing);
}

export function invalidateStudioSession(changing = false) {
  // A tab can miss a login change before hydration. Invalidate old Studio
  // views before the request and rotate again when the new session arrives.
  try {
    const value = changing ? "changing" : crypto.randomUUID();
    const lifetime = changing ? 120 : 604800;
    document.cookie = `${studioRevision}=${value}; Path=/studio; Max-Age=${lifetime}; SameSite=Lax; Secure`;
  } catch {
    // Login may continue, but this view can no longer verify a live confirmation.
    revisionUnavailable = true;
  }
}

function revisionChanged(fields: string[], revision?: string) {
  const revisions = fields.filter(field => field.startsWith(studioRevision + "="));
  return revision === "changing" ||
    (revision === undefined ? revisions.length !== 0 : revisions.length !== 1 || revisions[0] !== studioRevision + "=" + revision);
}

// A live launch needs the same Studio session even if checkout is disabled.
// Unlike funding, it does not require a Privy display cookie.
export function studioSessionChanged(revision?: string) {
  try {
    return revisionUnavailable || revisionChanged(document.cookie.split(/;\s*/), revision);
  } catch {
    return true;
  }
}

export function currentFundingSession(revision?: string) {
  try {
    const fields = document.cookie.split(/;\s*/);
    // The display cookie expires with the login. It can veto checkout but
    // cannot establish identity or application status.
    return !revisionUnavailable && fields.includes("zolva_login=privy") && !revisionChanged(fields, revision);
  } catch {
    return false;
  }
}
