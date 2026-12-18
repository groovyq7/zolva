import { describe, expect, it } from "vitest";

import { isBrowserVisit, mcpLandingPage } from "./mcp-landing";

const URL = "https://zolvaagent.app/mcp";
const BROWSER_ACCEPT = "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8";

describe("isBrowserVisit", () => {
  it("is true for a browser page load", () => {
    expect(isBrowserVisit(new Request(URL, { headers: { accept: BROWSER_ACCEPT } }))).toBe(true);
  });

  it("is false for MCP clients", () => {
    expect(isBrowserVisit(new Request(URL, { headers: { accept: "application/json, text/event-stream" } }))).toBe(false);
    expect(isBrowserVisit(new Request(URL, { headers: { accept: "text/event-stream" } }))).toBe(false);
    expect(isBrowserVisit(new Request(URL, { method: "POST", headers: { accept: BROWSER_ACCEPT }, body: "{}" }))).toBe(false);
    expect(isBrowserVisit(new Request(URL))).toBe(false);
  });
});

describe("mcpLandingPage", () => {
  it("is an HTML page that links to the docs", async () => {
    const response = mcpLandingPage();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(await response.text()).toContain('href="https://zolvaagent.app/docs/mcp"');
  });
});
