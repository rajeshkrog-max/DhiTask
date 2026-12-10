/**
 * Drizzle Kit config.
 *
 * `pnpm exec drizzle-kit generate` writes SQL from `src/db/schema` into
 * `./drizzle`. You do not need a running database to preview the site, and
 * you should not generate a migration until DATABASE_URL points at a real
 * Postgres with pgvector available.
 */
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5432/dhirise",
  },
  strict: true,
  verbose: true,
});
