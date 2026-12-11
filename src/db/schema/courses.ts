/**
 * `courses` — one exam the student is preparing.
 *
 * A course is the container for documents, concepts, and a study plan.
 * "Biology — NEET / Class 12" on the landing page is a course whose
 * `exam_date` drives backward scheduling.
 */
import { date, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import type { PreparedNotes } from "@/db/records";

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
  /** planned | active | prepared. In the app a course is a chapter (docs/PRODUCT_FLOW.md). */
  status: text("status").notNull().default("active"),
  /** The ready sample this chapter was copied from, if any. */
  sampleId: text("sample_id"),
  preparedAt: timestamp("prepared_at", { withTimezone: true }),
  preparedNotes: jsonb("prepared_notes").$type<PreparedNotes>(),
  ...timestamps(),
});
