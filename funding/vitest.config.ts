import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Shared files in ../lib import viem too. Point them at this package's copy so
// tests run against the exact versions the checkout ships with.
export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\//, replacement: here("../") },
      { find: /^viem($|\/)/, replacement: here("./node_modules/viem$1") },
    ],
  },
  test: { root: here("."), include: ["**/*.test.ts"], exclude: ["node_modules/**", "dist/**"] },
});
