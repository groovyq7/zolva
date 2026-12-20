import { describe, expect, it } from "vitest";

import { fundingOpeners, fundingOrigin } from "./funding-origins";

describe("Spice checkout origins", () => {
  const checkout = "https://fund.zolvaagent.app";
  const local = "http://127.0.0.1:3000";

  it.each(["https://zolvaagent.app", "https://www.zolvaagent.app"])("pairs %s with the configured HTTPS checkout", (studio) => {
    expect(fundingOrigin(checkout, studio)).toBe(checkout);
    expect(fundingOpeners(checkout)).toContain(studio);
    expect(fundingOrigin(local, studio)).toBeNull();
    for (const value of [undefined, "", studio, "https://zolva.spicenet.io", "http://fund.zolvaagent.app", "https://fund.zolvaagent.app.evil.test",
      checkout + "/pay", checkout + ":443", "https://app@fund.zolvaagent.app", "https://zolvaagent.app"]) {
      expect(fundingOrigin(value, studio)).toBeNull();
    }
  });

  it("rejects unrelated openers and never mixes local and production sessions", () => {
    for (const other of ["null", "http://zolvaagent.app", "https://zolvaagent.app.evil.test", "https://trade.zolvaagent.app", "http://localhost:48766"]) {
      expect(fundingOpeners(checkout)).not.toContain(other);
      expect(fundingOrigin(checkout, other)).toBeNull();
    }
    expect(fundingOpeners(local)).toEqual(["http://localhost:48766"]);
    expect(fundingOrigin(local, "http://localhost:48766")).toBe(local);
    expect(fundingOpeners("https://example.org")).toEqual([]);
  });
});
