/**
 * `questions` — MCQ and true/false checks cut from a concept.
 *
 * `pool` says who may draw the row: placement, warm-up, quiz, or `both`
 * (placement and warm-up share it). `answer_index` is the correct choice.
 * A quiz material may attach rows via `material_id`; course checks leave it null.
 */
import { index, integer, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";

import { concepts } from "./concepts";
import { questionFormatEnum, questionPoolEnum } from "./enums";
import { materials } from "./materials";

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    conceptId: uuid("concept_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    materialId: uuid("material_id").references(() => materials.id, { onDelete: "cascade" }),
    pool: questionPoolEnum("pool").notNull().default("both"),
    format: questionFormatEnum("format").notNull(),
    prompt: text("prompt").notNull(),
    choices: jsonb("choices").$type<string[]>().notNull(),
    answerIndex: integer("answer_index").notNull(),
    explanation: text("explanation").notNull().default(""),
    /** Per choice: why a wrong pick is tempting (null for the right choice). Feeds mistake tagging. */
    choiceNotes: jsonb("choice_notes").$type<(string | null)[]>(),
    sourcePage: integer("source_page"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [
    index("questions_concept_idx").on(table.conceptId),
    index("questions_material_idx").on(table.materialId),
  ],
);
