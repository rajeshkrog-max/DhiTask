/**
 * `xp_events` and `energy_events` — rewards and the daily material cap.
 *
 * XP: `dedupe_key` is unique. A repeat review inside the anti-farming window
 * uses the same key (`userId:conceptId:window`) and the insert conflicts, so
 * the API awards 0 XP. Streaks are derived from distinct days with a real
 * (amount > 0) event — they are not a counter the client can increment.
 *
 * Energy: one row per material Dhi accepts on a calendar day in the student's
 * timezone. Free / Pro / Ultra caps are 3 / 30 / 100 rows per `used_on`.
 * Studying a document already counted does not insert another row.
 */
import { date, index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { createdAtColumn } from "./columns";
import { concepts } from "./concepts";
import { documents } from "./documents";
import { xpKindEnum } from "./enums";
import { users } from "./users";

export const xpEvents = pgTable(
  "xp_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    conceptId: uuid("concept_id").references(() => concepts.id, { onDelete: "set null" }),
    kind: xpKindEnum("kind").notNull(),
    amount: integer("amount").notNull(),
    dedupeKey: text("dedupe_key").notNull(),
    metadata: jsonb("metadata").$type<Record<string, string | number>>(),
    createdAt: createdAtColumn(),
  },
  (table) => [
    uniqueIndex("xp_events_dedupe_uidx").on(table.dedupeKey),
    index("xp_events_user_idx").on(table.userId, table.createdAt),
  ],
);

export const energyEvents = pgTable(
  "energy_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    usedOn: date("used_on").notNull(),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("energy_events_user_day_idx").on(table.userId, table.usedOn),
    uniqueIndex("energy_events_once_uidx").on(table.userId, table.documentId, table.usedOn),
  ],
);
