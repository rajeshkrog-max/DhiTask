/**
 * Postgres enums shared by the product tables.
 *
 * Values are stable API strings — they match the unions in `src/types/api.ts`.
 * Add a value with a migration; do not rename one in place.
 */
import { pgEnum } from "drizzle-orm/pg-core";

export const examTrackEnum = pgEnum("exam_track", [
  "cbse",
  "icse",
  "neet",
  "jee",
  "upsc",
  "university",
]);

export const planTierEnum = pgEnum("plan_tier", ["free", "pro", "ultra"]);

export const languageModeEnum = pgEnum("language_mode", ["english", "hinglish"]);

export const documentSourceEnum = pgEnum("document_source", ["pdf", "ncert", "notes"]);

export const documentStatusEnum = pgEnum("document_status", [
  "uploaded",
  "processing",
  "ready",
  "failed",
]);

export const planStatusEnum = pgEnum("plan_status", ["draft", "active", "completed"]);

export const activityEnum = pgEnum("activity_kind", ["learn", "flashcards", "quiz"]);

export const taskStatusEnum = pgEnum("task_status", ["planned", "done", "skipped"]);

export const messageRoleEnum = pgEnum("message_role", ["student", "dhi", "system"]);

export const xpKindEnum = pgEnum("xp_kind", ["session", "review", "quiz", "adjustment"]);
