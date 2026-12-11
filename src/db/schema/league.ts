/**
 * `league_rivals` and `video_grants`.
 *
 * Rivals are the other students in the Bronze league. They are seed data,
 * not accounts. The signed-in student's row is computed from `xp_events`
 * at read time so the board moves when they earn XP.
 *
 * `video_grants.used` counts the free lesson preview taken in `month_key`
 * (`YYYY-MM`, Asia/Kolkata). Free tier allows one.
 */
import { index, integer, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { users } from "./users";

export const leagueRivals = pgTable("league_rivals", {
  id: uuid("id").primaryKey().defaultRandom(),
  displayName: text("display_name").notNull(),
  xp: integer("xp").notNull(),
  streak: integer("streak").notNull().default(0),
});

export const videoGrants = pgTable(
  "video_grants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    monthKey: text("month_key").notNull(),
    used: integer("used").notNull().default(0),
  },
  (table) => [uniqueIndex("video_grants_user_month_uidx").on(table.userId, table.monthKey), index("video_grants_user_idx").on(table.userId)],
);
