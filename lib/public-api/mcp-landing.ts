/**
 * What a person sees when they open https://zolvaagent.app/mcp in a browser. The URL is an MCP endpoint
 * (Streamable HTTP), so a browser's plain GET would otherwise get the SDK's JSON "Not Acceptable" error.
 * MCP clients always accept application/json or text/event-stream and never send a text/html-only GET,
 * so they never get this page. Pure, so it is unit tested.
 */

/** A browser page load: a GET that asks for HTML and not for an MCP stream. */
export function isBrowserVisit(request: Request): boolean {
  if (request.method !== "GET") return false;
  const accept = request.headers.get("accept") ?? "";
  return accept.includes("text/html") && !accept.includes("text/event-stream");
}

export function mcpLandingPage(): Response {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Zolva MCP server</title>
<style>
  :root { color-scheme: light dark; --bg: #0b0f0e; --text: #e8ecea; --muted: #9aa5a0; --accent: #5ee0a0; --code: #151b19; }
  @media (prefers-color-scheme: light) { :root { --bg: #f7f8f7; --text: #111614; --muted: #5b6661; --accent: #0f8a55; --code: #eceeed; } }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--text); font: 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 34rem; padding: 2rem 1.5rem; }
  h1 { font-size: 1.5rem; margin: 0 0 0.75rem; }
  p { margin: 0 0 1rem; color: var(--muted); }
  code { background: var(--code); color: var(--text); padding: 0.15rem 0.4rem; border-radius: 4px; font-size: 0.9em; }
  a { color: var(--accent); }
</style>
</head>
<body>
<main>
  <h1>This is Zolva's MCP endpoint</h1>
  <p>It is meant for AI assistants such as Claude, Cursor or Codex, not for a browser. Add <code>https://zolvaagent.app/mcp</code> to your assistant as a remote MCP server (Streamable HTTP); no key is needed to read.</p>
  <p><a href="https://zolvaagent.app/docs/mcp">Setup, tools and examples in the docs</a></p>
</main>
</body>
</html>`;
  return new Response(html, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
