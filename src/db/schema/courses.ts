/**
 * `courses` — one exam the student is preparing.
 *
 * A course is the container for documents, concepts, and a study plan.
 * "Biology — NEET / Class 12" on the landing page is a course whose
 * `exam_date` drives backward scheduling.
 */
import { date, pgTable, text, uuid } from "drizzle-orm/pg-core";

import { timestamps } from "./columns";
import { examTrackEnum } from "./enums";
import { users } from "./users";

export const courses = pgTable("courses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  examTrack: examTrackEnum("exam_track").notNull(),
  subject: text("subject").notNull(),
  classLevel: text("class_level"),
  examDate: date("exam_date").notNull(),
  ...timestamps(),
});
