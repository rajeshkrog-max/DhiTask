/**
 * `document_pages` — text extracted from one PDF page.
 *
 * The original bytes stay in storage (`documents.storage_key`). This table
 * is what Dhi cites and what the in-app source viewer renders. `page_number`
 * is 1-based and matches the citation chip (`p. 1`).
 */
import { integer, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";

import { documents } from "./documents";

export const documentPages = pgTable(
  "document_pages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    pageNumber: integer("page_number").notNull(),
    text: text("text").notNull().default(""),
  },
  (table) => [uniqueIndex("document_pages_uidx").on(table.documentId, table.pageNumber)],
);
