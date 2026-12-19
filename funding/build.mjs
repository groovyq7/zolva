import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";

// A static frontend served separately by Spicenet. No server or private configuration.
const outdir = ".tmp/spice-funding";
await mkdir(outdir, { recursive: true });
await build({
  entryPoints: ["funding/index.tsx"], bundle: true, minify: true, outdir, splitting: true,
  platform: "browser", format: "esm", jsx: "automatic", target: "es2022",
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
  legalComments: "linked",
});
await copyFile("funding/index.html", outdir + "/index.html");
