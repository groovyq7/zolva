import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { beginSessionChange, currentFundingSession, invalidateFunding, studioRevision, studioSessionChanged } from "./funding-session";

const on = "https://fund.zolvaagent.app";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SPICE_FUNDING_ORIGIN", on);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const revisionOf = (cookie: string) => cookie.split(";")[0].split("=")[1];

describe("Studio funding session, funding off", () => {
  it("writes no cookie and never blocks a launch", () => {
    for (const value of [undefined, ""]) {
      vi.stubEnv("NEXT_PUBLIC_SPICE_FUNDING_ORIGIN", value);
      const set = vi.fn();
      vi.stubGlobal("document", Object.defineProperty({}, "cookie", { set, get: () => "zolva_login=wallet; " + studioRevision + "=old" }));
      invalidateFunding();
      beginSessionChange()(true);
      beginSessionChange()(false);
      expect(set).not.toHaveBeenCalled();
      expect(studioSessionChanged()).toBe(false);
      expect(studioSessionChanged("other")).toBe(false);
      expect(currentFundingSession("old")).toBe(false);
    }
  });
});

describe("Studio funding session, funding on", () => {
  const login = "zolva_login=privy";

  it("invalidates old views during a login and rotates when it succeeds", () => {
    const view = { cookie: "zolva_login=wallet" };
    vi.stubGlobal("document", view);
    expect(studioSessionChanged()).toBe(false);
    const finish = beginSessionChange();
    expect(view.cookie).toContain("changing; Path=/studio; Max-Age=120;");
    expect(studioSessionChanged()).toBe(true);
    expect(studioSessionChanged("changing")).toBe(true);
    finish(true);
    const revision = revisionOf(view.cookie);
    expect(revision).not.toBe("changing");
    expect(studioSessionChanged()).toBe(true);
    expect(studioSessionChanged(revision)).toBe(false);
    invalidateFunding();
    expect(studioSessionChanged(revision)).toBe(true);
  });

  it("restores the old revision when the login fails", () => {
    const view = { cookie: studioRevision + "=original" };
    vi.stubGlobal("document", view);
    const finish = beginSessionChange();
    expect(studioSessionChanged("original")).toBe(true);
    finish(false);
    expect(revisionOf(view.cookie)).toBe("original");
    expect(studioSessionChanged("original")).toBe(false);
  });

  it("clears the revision after a failed first login", () => {
    const view = { cookie: "" };
    vi.stubGlobal("document", view);
    beginSessionChange()(false);
    expect(view.cookie).toContain("Max-Age=0;");
  });

  it("requires the existing login even when the revision matches", () => {
    const view = { cookie: login + "; " + studioRevision + "=original" };
    vi.stubGlobal("document", view);
    expect(currentFundingSession("original")).toBe(true);
    view.cookie = studioRevision + "=original";
    expect(currentFundingSession("original")).toBe(false);
    view.cookie += "; zolva_login=wallet";
    expect(currentFundingSession("original")).toBe(false);
  });

  it("rejects a missed switch before hydration, including a session without a previous revision", () => {
    const view = { cookie: login };
    vi.stubGlobal("document", view);
    expect(currentFundingSession()).toBe(true);
    expect(currentFundingSession("old")).toBe(false);
    view.cookie += "; " + studioRevision + "=new";
    expect(currentFundingSession()).toBe(false);
    expect(currentFundingSession("old")).toBe(false);
    expect(currentFundingSession("new")).toBe(true);
    view.cookie += "; " + studioRevision + "=old";
    expect(currentFundingSession("new")).toBe(false);
  });

  it("rotates to a new value each time", () => {
    const view = { cookie: login };
    vi.stubGlobal("document", view);
    invalidateFunding();
    const first = view.cookie;
    invalidateFunding();
    expect(view.cookie).not.toBe(first);
    expect(view.cookie).not.toContain("changing");
  });

  it("blocks live confirmations when a Studio cannot read its revision", () => {
    vi.stubGlobal("document", Object.defineProperty({}, "cookie", { get() { throw new Error("Read blocked"); } }));
    expect(studioSessionChanged()).toBe(true);
    expect(studioSessionChanged("original")).toBe(true);
    expect(currentFundingSession()).toBe(false);
  });

  it("blocks live confirmation after a failed revision write", () => {
    const set = vi.fn(() => { throw new Error("Storage blocked"); });
    vi.stubGlobal("document", Object.defineProperty({}, "cookie", { set, get: () => login }));
    expect(() => invalidateFunding()).not.toThrow();
    expect(set).toHaveBeenCalledOnce();
    expect(studioSessionChanged()).toBe(true);
    expect(currentFundingSession()).toBe(false);
  });
});
