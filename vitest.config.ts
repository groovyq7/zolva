import { configDefaults, defineConfig } from "vitest/config";

// funding/ is its own package with its own packages and tests (cd funding && npm test).
export default defineConfig({
  test: { exclude: [...configDefaults.exclude, "funding/**"] },
});
