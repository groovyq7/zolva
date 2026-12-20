import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// A static frontend hosted by Zolva on fund.zolvaagent.app (wrangler.jsonc).
// No server or private configuration.
const here = dirname(fileURLToPath(import.meta.url));
const outdir = resolve(here, "dist");
await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });

// Shared files in ../lib import packages too. Resolve every package from this
// folder so the bundle only contains the versions pinned in funding/package.json.
const ownPackages = {
  name: "own-packages",
  setup(builder) {
    builder.onResolve({ filter: /^[^./]/ }, async (args) => {
      if (args.path.startsWith("@/") || args.pluginData?.own) return undefined;
      if (args.importer.startsWith(here) && !args.importer.includes("node_modules")) return undefined;
      if (args.importer.includes("node_modules")) return undefined;
      return builder.resolve(args.path, { kind: args.kind, resolveDir: here, pluginData: { own: true } });
    });
  },
};

await build({
  entryPoints: [resolve(here, "index.tsx")], bundle: true, minify: true, outdir, splitting: true,
  platform: "browser", format: "esm", jsx: "automatic", target: "es2022",
  tsconfig: resolve(here, "tsconfig.json"), plugins: [ownPackages],
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  legalComments: "linked",
});
await copyFile(resolve(here, "index.html"), resolve(outdir, "index.html"));

// Anyone can check which reviewed commit is live: https://fund.zolvaagent.app/version.json
const git = (...args) => execFileSync("git", args, { cwd: here, encoding: "utf8" }).trim();
const commit = git("rev-parse", "HEAD");
const clean = git("status", "--porcelain", "--", ".", "../lib") === "";
await writeFile(resolve(outdir, "version.json"), JSON.stringify({ commit, clean }) + "\n");

// The checkout must never run inside another site's frame.
await writeFile(resolve(outdir, "_headers"), `/*
  X-Frame-Options: DENY
  Content-Security-Policy: frame-ancestors 'none'
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
/version.json
  Access-Control-Allow-Origin: *
  Cache-Control: no-store
`);
