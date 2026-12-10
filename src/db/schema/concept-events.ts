/**
 * `concept_events` — one graded answer.
 *
 * Placement, warm-up, flashcards, and quizzes all insert here. The mastery
 * row is the cache; this table is the history. `dedupe_key` stops a retried
 * request from moving the score twice. `item_id` is the question or card,
 * used for the 10-minute XP cooldown.
 */
import { index, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { createdAtColumn } from "./columns";
import { concepts } from "./concepts";
import { courses } from "./courses";
import { eventOutcomeEnum, eventSourceEnum } from "./enums";
import { users } from "./users";

export const conceptEvents = pgTable(
  "concept_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    conceptId: uuid("concept_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    source: eventSourceEnum("source").notNull(),
    outcome: eventOutcomeEnum("outcome").notNull(),
    itemId: text("item_id").notNull(),
    dedupeKey: text("dedupe_key").notNull(),
    createdAt: createdAtColumn(),
  },
  (table) => [
    uniqueIndex("concept_events_dedupe_uidx").on(table.dedupeKey),
    index("concept_events_user_idx").on(table.userId, table.createdAt),
    index("concept_events_concept_idx").on(table.conceptId),
  ],
);
