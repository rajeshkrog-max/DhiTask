/**
 * `materials` — a generated deck, quiz, study guide, or video placeholder.
 *
 * Creating one spends ⚡1 (see `energy_events.ref_id` = this id). Flashcards
 * for a deck live on `flashcards.material_id`. A study guide keeps its
 * sections in `guide` so the reader does not need another table.
 */
import { boolean, index, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";

import { createdAtColumn } from "./columns";
import { concepts } from "./concepts";
import { courses } from "./courses";
import { difficultyEnum, materialKindEnum } from "./enums";
import { users } from "./users";

export type GuideSection = {
  heading: string;
  body: string;
  page: number | null;
};

export const materials = pgTable(
  "materials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    conceptId: uuid("concept_id").references(() => concepts.id, { onDelete: "set null" }),
    kind: materialKindEnum("kind").notNull(),
    title: text("title").notNull(),
    difficulty: difficultyEnum("difficulty").notNull().default("medium"),
    note: text("note").notNull().default(""),
    proModel: boolean("pro_model").notNull().default(false),
    guide: jsonb("guide").$type<GuideSection[] | null>(),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("materials_course_idx").on(table.courseId),
    index("materials_user_idx").on(table.userId),
  ],
);
