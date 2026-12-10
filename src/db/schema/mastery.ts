/**
 * `mastery` — one row per student per concept.
 *
 * `score` is the value at the last real review. `decayed_score` is what the
 * UI shows today, cooled by time since `last_reviewed_at`. A nightly job
 * (later) recomputes decay; the column is stored so the plan page does not
 * recompute it on every read. Unique on (user, concept).
 */
import { index, integer, pgTable, real, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { timestamps } from "./columns";
import { concepts } from "./concepts";
import { users } from "./users";

export const mastery = pgTable(
  "mastery",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    conceptId: uuid("concept_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    score: real("score").notNull().default(0),
    decayedScore: real("decayed_score").notNull().default(0),
    reviewCount: integer("review_count").notNull().default(0),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("mastery_user_concept_uidx").on(table.userId, table.conceptId),
    index("mastery_user_idx").on(table.userId),
  ],
);
