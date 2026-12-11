/**
 * `documents` — an uploaded PDF, NCERT chapter, or notes file.
 *
 * Bytes live in R2 (`storage_key`). Postgres keeps status and page count so
 * the planner can run without fetching the object. One successful row is one
 * "material" for the daily energy limit (see `energy_events`).
 */
import { jsonb, index, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";

import { timestamps } from "./columns";
import { courses } from "./courses";
import { documentSourceEnum, documentStatusEnum } from "./enums";
import { users } from "./users";

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    source: documentSourceEnum("source").notNull(),
    storageKey: text("storage_key").notNull(),
    mimeType: text("mime_type").notNull().default("application/pdf"),
    pageCount: integer("page_count"),
    status: documentStatusEnum("status").notNull().default("uploaded"),
    error: text("error"),
    /** How the course was built (AI or rules, OCR pages, quality-gate counts). See docs/QUALITY.md. */
    buildReport: jsonb("build_report").$type<Record<string, unknown>>(),
    ...timestamps(),
  },
  (table) => [
    index("documents_user_idx").on(table.userId),
    index("documents_course_idx").on(table.courseId),
  ],
);
