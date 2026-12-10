/**
 * `users` — the student.
 *
 * The id is text so it can be the Better Auth user id when auth is wired
 * (Better Auth issues string ids). Product columns live on this table for
 * now. If the Better Auth CLI wants a pristine `user` table, move
 * `exam_track`, `language_mode`, `tier`, and `timezone` into a `profiles`
 * table and point the foreign keys at it — the rest of the schema only
 * cares that the id is stable.
 *
 * Session and account tables are intentionally absent. Add them with the
 * Better Auth adapter so we do not drift from its column names.
 */
import { boolean, pgTable, text } from "drizzle-orm/pg-core";

import { timestamps } from "./columns";
import { examTrackEnum, languageModeEnum, planTierEnum } from "./enums";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  image: text("image"),
  emailVerified: boolean("email_verified").notNull().default(false),
  examTrack: examTrackEnum("exam_track"),
  languageMode: languageModeEnum("language_mode").notNull().default("english"),
  tier: planTierEnum("tier").notNull().default("free"),
  timezone: text("timezone").notNull().default("Asia/Kolkata"),
  ...timestamps(),
});
