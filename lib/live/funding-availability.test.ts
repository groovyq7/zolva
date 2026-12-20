import { afterEach, describe, expect, it, vi } from "vitest";

import { checkoutOrigin as host, configuredFundingOrigin, fundingAvailable, fundingOrigin, spicenetSwitch } from "./funding-origins";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Spicenet funding switch", () => {
  it("stays off until Zolva opts in, then pairs only the two production origins", () => {
    for (const value of [undefined, ""]) {
      vi.stubEnv("NEXT_PUBLIC_SPICE_FUNDING_ORIGIN", value);
      expect(configuredFundingOrigin()).toBeNull();
      expect(fundingOrigin(configuredFundingOrigin(), "https://zolvaagent.app")).toBeNull();
    }
    vi.stubEnv("NEXT_PUBLIC_SPICE_FUNDING_ORIGIN", host);
    for (const studio of ["https://zolvaagent.app", "https://www.zolvaagent.app"]) {
      expect(fundingOrigin(configuredFundingOrigin(), studio)).toBe(host);
    }
    expect(fundingOrigin(configuredFundingOrigin(), "http://localhost:48766")).toBeNull();
    expect(fundingOrigin(configuredFundingOrigin(), "https://zolvaagent.app.example.org")).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SPICE_FUNDING_ORIGIN", "https://zolva.spicenet.io");
    expect(fundingOrigin(configuredFundingOrigin(), "https://zolvaagent.app")).toBeNull();
  });

  it("reads only the fixed public switch on each check and never sends user data", async () => {
    const request = vi.fn()
      .mockResolvedValueOnce(Response.json({ enabled: true, checkout: "https://example.org" }))
      .mockResolvedValueOnce(Response.json({ enabled: false }));
    vi.stubGlobal("fetch", request);
    expect(await fundingAvailable(host)).toBe(true);
    expect(await fundingAvailable(host)).toBe(false);
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenCalledWith(spicenetSwitch, {
      credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
      redirect: "error", signal: expect.any(AbortSignal),
    });
  });

  it("keeps the local test pair isolated and rejects every other destination", async () => {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    expect(await fundingAvailable("http://127.0.0.1:3000")).toBe(true);
    expect(await fundingAvailable(host + ".example.org")).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it("keeps new deposits off on malformed, failed, redirected or missing responses", async () => {
    const request = vi.fn();
    vi.stubGlobal("fetch", request);
    for (const response of [
      Response.json({ enabled: "true" }), Response.json({ enabled: 1 }), Response.json({}),
      Response.json({ enabled: true }, { status: 503 }), new Response('{"enabled":true}'),
      new Response("{", { headers: { "content-type": "application/json" } }),
      Response.redirect("https://example.org"), Response.json(null),
    ]) {
      request.mockResolvedValueOnce(response);
      expect(await fundingAvailable(host)).toBe(false);
    }
    request.mockRejectedValueOnce(new Error("timeout"));
    expect(await fundingAvailable(host)).toBe(false);
  });
});
