import { afterEach, describe, expect, it, vi } from "vitest";

import { currentFundingSession, invalidateFunding, studioRevision } from "./funding-session";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Studio funding session", () => {
  const login = "zolva_login=privy";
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

  it("expires an interrupted login quickly and rotates after login", () => {
    const view = { cookie: login };
    vi.stubGlobal("document", view);
    vi.stubEnv("NEXT_PUBLIC_SPICE_FUNDING_ORIGIN", "https://zolva.spicenet.io");
    invalidateFunding(true);
    expect(view.cookie).toContain("changing; Path=/studio; Max-Age=120;");
    view.cookie = login + "; " + studioRevision + "=changing";
    expect(currentFundingSession("changing")).toBe(false);
    invalidateFunding();
    const first = view.cookie;
    invalidateFunding();
    expect(view.cookie).not.toBe(first);
    expect(view.cookie).not.toContain("changing");
  });

  it("leaves the host alone when funding is disabled or storage is restricted", () => {
    const set = vi.fn(() => { throw new Error("Storage blocked"); });
    vi.stubGlobal("document", Object.defineProperty({}, "cookie", { set, get: () => login }));
    vi.stubEnv("NEXT_PUBLIC_SPICE_FUNDING_ORIGIN", "");
    invalidateFunding();
    expect(set).not.toHaveBeenCalled();
    vi.stubEnv("NEXT_PUBLIC_SPICE_FUNDING_ORIGIN", "https://zolva.spicenet.io");
    expect(() => invalidateFunding()).not.toThrow();
    expect(set).toHaveBeenCalledOnce();
    expect(currentFundingSession()).toBe(false);
  });
});
