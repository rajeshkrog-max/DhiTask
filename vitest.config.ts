/**
 * Unit tests for the pure study engines.
 *
 * These modules do not touch Postgres, R2, or the network. `pnpm test`
 * runs them with Vitest in Node. Path alias `@/` matches the Next.js app.
 */
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
