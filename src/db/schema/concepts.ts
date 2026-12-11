/**
 * `concepts` — a teachable idea extracted from a document.
 *
 * Dhi chats, flashcards, mastery, and study-plan tasks all point here.
 * `embedding` is pgvector(1536), nullable until the embedding job finishes,
 * with an HNSW cosine index for "find related concepts" retrieval.
 *
 * Drizzle does not create the extension. The first migration must include
 * `CREATE EXTENSION IF NOT EXISTS vector`.
 */
import { type AnyPgColumn, index, integer, jsonb, pgTable, text, uuid, vector } from "drizzle-orm/pg-core";

import { EMBEDDING_DIMENSIONS, createdAtColumn } from "./columns";
import { courses } from "./courses";
import { documents } from "./documents";

export const concepts = pgTable(
  "concepts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => concepts.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    summary: text("summary").notNull().default(""),
    /** Phrases the chat underlines. Empty until extraction finishes. */
    terms: jsonb("terms").$type<string[]>().notNull().default([]),
    /** Common wrong beliefs about the topic, from the AI course builder. */
    misconceptions: jsonb("misconceptions").$type<string[]>().notNull().default([]),
    pageStart: integer("page_start"),
    pageEnd: integer("page_end"),
    sortOrder: integer("sort_order").notNull().default(0),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    createdAt: createdAtColumn(),
  },
  (table) => [
    index("concepts_document_idx").on(table.documentId),
    index("concepts_course_idx").on(table.courseId),
    index("concepts_embedding_hnsw").using("hnsw", table.embedding.op("vector_cosine_ops")),
  ],
);
