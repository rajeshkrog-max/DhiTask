/**
 * `flashcards` — spaced-repetition cards cut from a concept.
 *
 * Ease and interval follow SM-2 style fields (ease starts at 2.5). The
 * landing flip-card is a static preview of this table, not a writer.
 * `source_page` is what the UI shows as `p. 142`.
 */
import { date, index, integer, pgTable, real, text, uuid } from "drizzle-orm/pg-core";

import { createdAtColumn } from "./columns";
import { concepts } from "./concepts";
import { materials } from "./materials";
import { users } from "./users";

export const flashcards = pgTable(
  "flashcards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    conceptId: uuid("concept_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    materialId: uuid("material_id").references(() => materials.id, { onDelete: "cascade" }),
    front: text("front").notNull(),
    back: text("back").notNull(),
    /** Shown as the "Tested Concept" chip once the card is flipped. */
    testedConcept: text("tested_concept").notNull().default(""),
    sourcePage: integer("source_page"),
    ease: real("ease").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(0),
    dueOn: date("due_on").notNull(),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("flashcards_user_due_idx").on(table.userId, table.dueOn),
    index("flashcards_concept_idx").on(table.conceptId),
  ],
);
