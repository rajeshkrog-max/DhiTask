/**
 * `study_plans` and `study_tasks` — the backward-scheduled plan.
 *
 * A plan belongs to one course and one exam date. Tasks are the nodes on
 * the path the landing card previews: a date, an activity, and a duration.
 * Rescheduling a missed day updates `scheduled_on` and `status`; it does
 * not delete history.
 */
import { date, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { createdAtColumn, timestamps } from "./columns";
import { concepts } from "./concepts";
import { courses } from "./courses";
import { activityEnum, planGoalEnum, planStatusEnum, taskStatusEnum } from "./enums";
import { users } from "./users";

export const studyPlans = pgTable(
  "study_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("Study plan"),
    goal: planGoalEnum("goal").notNull().default("final_exam"),
    examDate: date("exam_date").notNull(),
    dailyMinutes: integer("daily_minutes").notNull().default(60),
    status: planStatusEnum("status").notNull().default("draft"),
    /** trial (7 days, one chapter) | chapter (one chapter of a full roadmap). Replaced plans go back to draft. */
    kind: text("kind").notNull().default("chapter"),
    totalTasks: integer("total_tasks").notNull().default(0),
    completedTasks: integer("completed_tasks").notNull().default(0),
    ...timestamps(),
  },
  (table) => [
    index("study_plans_user_idx").on(table.userId),
    index("study_plans_course_idx").on(table.courseId),
  ],
);

export const studyTasks = pgTable(
  "study_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    conceptId: uuid("concept_id").references(() => concepts.id, { onDelete: "set null" }),
    scheduledOn: date("scheduled_on").notNull(),
    title: text("title").notNull(),
    activity: activityEnum("activity").notNull(),
    durationMin: integer("duration_min").notNull(),
    status: taskStatusEnum("status").notNull().default("planned"),
    sortOrder: integer("sort_order").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("study_tasks_plan_idx").on(table.planId),
    index("study_tasks_schedule_idx").on(table.planId, table.scheduledOn),
  ],
);
