/**
 * Database client placeholder.
 *
 * The landing page must not import this module. `server-only` makes that a
 * build error if a client component tries. Importing the module does not
 * connect: `getDb` throws until Postgres is wired, so a missing DATABASE_URL
 * cannot crash `pnpm dev`.
 *
 * When you wire it, install `pg` and replace `getDb` with:
 *
 *   import { drizzle } from "drizzle-orm/node-postgres";
 *   import pg from "pg";
 *   import * as schema from "@/db/schema";
 *
 *   const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
 *   export const db = drizzle({ client: pool, schema });
 *
 * Run `CREATE EXTENSION IF NOT EXISTS vector` before the first migration.
 */
import "server-only";

import * as schema from "@/db/schema";

export { schema };

export const DATABASE_CLIENT_WIRED = false as const;

export function getDb(): never {
  throw new Error(
    "Database client is not wired. The landing page does not call getDb(). See src/db/index.ts.",
  );
}
