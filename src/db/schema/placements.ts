/**
 * `placement_attempts` — one adaptive diagnostic sitting.
 *
 * `asked` is the ordered list of graded items. The stop rule in
 * `src/server/placement/adaptive.ts` reads this list; the row is finished
 * once the rule says stop or the student has answered five.
 */
import { boolean, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { courses } from "./courses";
import { users } from "./users";

export type PlacementAnswer = {
  questionId: string;
  conceptId: string;
  outcome: "correct" | "incorrect" | "unknown";
};

export const placementAttempts = pgTable(
  "placement_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    finished: boolean("finished").notNull().default(false),
    asked: jsonb("asked").$type<PlacementAnswer[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("placement_attempts_user_idx").on(table.userId, table.courseId)],
);
