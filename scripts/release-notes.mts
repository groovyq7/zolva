/**
 * Release notes for a GitHub release, written from the public dev log (lib/devlog.ts), so nothing is
 * written twice. Read only: it prints Markdown; publishing the release is a separate, deliberate step
 * (gh release create ... --notes-file).
 *
 *   npm run release:notes -- --since 2026-11-17 [--until 2026-12-02] [--tag v2026.12.03]
 *
 * Every entry in the range is listed under its area: its title, its first sentence and its sources.
 */
import { DEVLOG, DEVLOG_AREAS, type DevlogEntry } from "../lib/devlog.ts";

const SITE = "https://zolvaagent.app";

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

/** The first sentence of an entry's body: short enough for a list, the full text stays on /devlog. */
export function firstSentence(body: string): string {
  const match = body.match(/^.*?[.!?](?=\s+[A-Z(]|$)/);
  return (match ? match[0] : body).trim();
}

export function releaseNotes(entries: DevlogEntry[], range: { since: string; until: string }): string {
  const chosen = entries.filter((entry) => entry.date >= range.since && entry.date <= range.until);
  const lines: string[] = [
    `What shipped on Zolva from ${range.since} to ${range.until}, from the public dev log. Every item links to its sources; the full text is on ${SITE}/devlog.`,
    "",
  ];
  for (const area of DEVLOG_AREAS) {
    const inArea = chosen.filter((entry) => entry.area === area).sort((a, b) => b.date.localeCompare(a.date));
    if (!inArea.length) continue;
    lines.push(`## ${area}`, "");
    for (const entry of inArea) {
      const sources = entry.sources.map((source) => `[${source.label}](${source.href})`).join(", ");
      lines.push(`- **${entry.title}** (${entry.date}). ${firstSentence(entry.body)} [Details](${SITE}/devlog#${entry.id})${sources ? `. Sources: ${sources}` : ""}`);
    }
    lines.push("");
  }
  lines.push("Paper results are hypothetical and not investment advice.");
  return lines.join("\n");
}

const since = argument("since");
if (!since || !/^\d{4}-\d{2}-\d{2}$/.test(since)) {
  console.error("Usage: npm run release:notes -- --since YYYY-MM-DD [--until YYYY-MM-DD]");
  process.exit(1);
}
const until = argument("until") ?? new Date().toISOString().slice(0, 10);
console.log(releaseNotes(DEVLOG, { since, until }));
