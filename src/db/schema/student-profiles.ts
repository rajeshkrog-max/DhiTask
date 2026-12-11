/**
 * `student_profiles` — what Dhi learns about a student in the welcome chat.
 *
 * One row per user. `student_code` is the short public ID shown on the
 * profile page (e.g. DR-7KQ2MX); the internal key stays `user_id`.
 * Lists (hard subjects, struggles, target exams) are jsonb string arrays so
 * new options need no migration. `onboarded_at` null means the welcome chat
 * has not finished, and the app sends the student to `/app/welcome`.
 * See docs/decisions/0005-welcome-and-student-profile.md.
 */
import { integer, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import type { RoadmapSettings, TrialSettings } from "@/db/records";

import { timestamps } from "./columns";
import { users } from "./users";

export const studentProfiles = pgTable("student_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  studentCode: text("student_code").notNull().unique(),
  fullName: text("full_name").notNull(),
  callName: text("call_name").notNull(),
  grade: text("grade"),
  board: text("board"),
  targetExams: jsonb("target_exams").$type<string[]>().notNull().default([]),
  school: text("school"),
  hardSubjects: jsonb("hard_subjects").$type<string[]>().notNull().default([]),
  struggles: jsonb("struggles").$type<string[]>().notNull().default([]),
  schoolUntil: text("school_until"),
  extraClasses: text("extra_classes"),
  homeworkLoad: text("homework_load"),
  examFeeling: text("exam_feeling"),
  dailyMinutes: integer("daily_minutes").notNull().default(60),
  /** When the student likes to study (planning chat): early_morning | after_school | evening | night. */
  studyTime: text("study_time"),
  /** How long they can focus in one go, in minutes (15, 25 or 40). */
  focusMinutes: integer("focus_minutes").notNull().default(25),
  /** The current 7-day trial: { courseId, start, end }. */
  trial: jsonb("trial").$type<TrialSettings>(),
  /** The full roadmap's settings, kept so Dhi can rebalance it (src/server/services/roadmap.ts). */
  roadmap: jsonb("roadmap").$type<RoadmapSettings>(),
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
  ...timestamps(),
});
