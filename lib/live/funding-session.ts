// A public revision can only invalidate an old Studio view. It carries no
// identity or credentials. The recipient still comes from the signed session.
export const studioRevision = "zolva_studio_revision";
let revisionUnavailable = false;

export function invalidateFunding(changing = false) {
  if (!process.env.NEXT_PUBLIC_SPICE_FUNDING_ORIGIN) return;
  // A tab can miss a login change before hydration. Invalidate old Studio
  // views before the request and rotate again when the new session arrives.
  try {
    const value = changing ? "changing" : crypto.randomUUID();
    const lifetime = changing ? 120 : 604800;
    document.cookie = `${studioRevision}=${value}; Path=/studio; Max-Age=${lifetime}; SameSite=Lax; Secure`;
  } catch {
    // A storage restriction must not interrupt login or trading.
    revisionUnavailable = true;
  }
}

export function currentFundingSession(revision?: string) {
  try {
    const fields = document.cookie.split(/;\s*/);
    const revisions = fields.filter(field => field.startsWith(studioRevision + "="));
    // The display cookie expires with the login. It can veto checkout but
    // cannot establish identity or application status.
    return !revisionUnavailable && fields.includes("zolva_login=privy") && revision !== "changing" &&
      (revision === undefined ? revisions.length === 0 : revisions.length === 1 && revisions[0] === studioRevision + "=" + revision);
  } catch {
    return false;
  }
}
