/**
 * `question_reports` — a student flagged a question (wrong answer, two
 * correct options, confusing, not in my notes, other).
 *
 * The question is hidden for that student at once. Reports are counted by
 * reason in the quality numbers (docs/QUALITY.md) so prompt fixes target
 * patterns across many uploads, not single PDFs.
 */
import { index, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { createdAtColumn } from "./columns";
import { concepts } from "./concepts";
import { courses } from "./courses";
import { questions } from "./questions";
import { users } from "./users";

export const questionReports = pgTable(
  "question_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    conceptId: uuid("concept_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    /** wrong_answer | two_correct | confusing | not_in_notes | other */
    reason: text("reason").notNull(),
    note: text("note"),
    createdAt: createdAtColumn(),
  },
  (table) => [
    uniqueIndex("question_reports_once_uidx").on(table.userId, table.questionId),
    index("question_reports_user_idx").on(table.userId),
  ],
);
