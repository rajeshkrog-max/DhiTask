/**
 * Database entry point.
 *
 * `getRepository()` is the only function services should call.
 * - `DATABASE_URL` set → Drizzle over `pg`, schema in `src/db/schema`.
 * - otherwise → JSON file under `data/dhirise.json`.
 *
 * Importing this module does not open a socket. The pool is created on the
 * first Postgres call. Client components cannot import this file (`server-only`).
 *
 * The landing page does not call `getRepository()`.
 */
import "server-only";

import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";

import { DrizzleRepository } from "@/db/drizzle-repository";
import { getJsonRepository } from "@/db/json-repository";
import type { DhiriseRepository } from "@/db/repository";
import * as schema from "@/db/schema";

export { schema };
export type { DhiriseRepository } from "@/db/repository";

let pool: pg.Pool | null = null;
let database: NodePgDatabase<typeof schema> | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb(): NodePgDatabase<typeof schema> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Local dev uses the JSON repository via getRepository().");
  }
  if (!database) {
    pool = new pg.Pool({ connectionString: url });
    database = drizzle({ client: pool, schema });
  }
  return database;
}

let repositoryPromise: Promise<DhiriseRepository> | null = null;

export function getRepository(): Promise<DhiriseRepository> {
  if (!repositoryPromise) {
    repositoryPromise = (async () => {
      const repo = isDatabaseConfigured() ? new DrizzleRepository(getDb()) : getJsonRepository();
      await repo.bootstrap();
      return repo;
    })();
  }
  return repositoryPromise;
}
