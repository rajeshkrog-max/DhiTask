/**
 * Shared column builders.
 *
 * Call these inside each `pgTable` — do not reuse one column object across
 * tables. Drizzle binds a builder to the first table that receives it.
 *
 * `EMBEDDING_DIMENSIONS` is the contract with the future embedding model.
 * Changing it requires a migration that rewrites `concepts.embedding`.
 */
import { timestamp } from "drizzle-orm/pg-core";

export const EMBEDDING_DIMENSIONS = 1536;

export function createdAtColumn() {
  return timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
}

export function updatedAtColumn() {
  return timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();
}

export function timestamps() {
  return {
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  };
}
