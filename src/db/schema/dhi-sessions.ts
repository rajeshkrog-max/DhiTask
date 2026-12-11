/**
 * `dhi_sessions` and `dhi_messages` — a tutoring conversation.
 *
 * Citations are stored on the message as JSON so a reply can point at more
 * than one page without a join. Shape: `{ documentId, page, quote? }[]`,
 * the same object as `CitationDTO`.
 */
import { boolean, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { createdAtColumn } from "./columns";
import { concepts } from "./concepts";
import { documents } from "./documents";
import { languageModeEnum, messageRoleEnum } from "./enums";
import { studyTasks } from "./study-plans";
import { users } from "./users";

export type StoredCitation = {
  documentId: string;
  page: number;
  quote?: string;
  label?: string;
};

export const dhiSessions = pgTable(
  "dhi_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    conceptId: uuid("concept_id")
      .notNull()
      .references(() => concepts.id, { onDelete: "cascade" }),
    documentId: uuid("document_id").references(() => documents.id, { onDelete: "set null" }),
    taskId: uuid("task_id").references(() => studyTasks.id, { onDelete: "set null" }),
    language: languageModeEnum("language").notNull().default("english"),
    openedAt: timestamp("opened_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
  },
  (table) => [index("dhi_sessions_user_idx").on(table.userId)],
);

export const dhiMessages = pgTable(
  "dhi_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => dhiSessions.id, { onDelete: "cascade" }),
    role: messageRoleEnum("role").notNull(),
    body: text("body").notNull(),
    citations: jsonb("citations").$type<StoredCitation[]>().notNull().default([]),
    /** True when this reply spent one Pro smart answer. */
    pro: boolean("pro").notNull().default(false),
    createdAt: createdAtColumn(),
  },
  (table) => [index("dhi_messages_session_idx").on(table.sessionId, table.createdAt)],
);
