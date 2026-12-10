/**
 * `learn_states` — where a Learn-with-Dhi session is in the 3-stage loop.
 *
 * Stage moves cards → warmup → chat → done. Warm-up progress is stored so
 * a refresh does not repeat a question or forget the score Dhi quotes.
 */
import { integer, jsonb, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";

import { learnStageEnum } from "./enums";
import { dhiSessions } from "./dhi-sessions";

export const learnStates = pgTable("learn_states", {
  sessionId: uuid("session_id")
    .primaryKey()
    .references(() => dhiSessions.id, { onDelete: "cascade" }),
  stage: learnStageEnum("stage").notNull().default("cards"),
  warmupCorrect: integer("warmup_correct").notNull().default(0),
  warmupAnswered: integer("warmup_answered").notNull().default(0),
  answeredIds: jsonb("answered_ids").$type<string[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
