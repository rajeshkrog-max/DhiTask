/**
 * GET /api/v1/documents/:documentId/pages/:page
 * One extracted page for the in-app source viewer, plus the page count.
 */
import { connection } from "next/server";

import { getRepository } from "@/db";
import { requireUser } from "@/server/auth/session";
import { jsonError, jsonOk, respond } from "@/server/http";


export async function GET(_request: Request, context: { params: Promise<{ documentId: string; page: string }> }) {
  await connection();
  const user = await requireUser();
  if (!user.ok) return respond(user);
  const { documentId, page } = await context.params;
  const pageNumber = Number(page);
  if (!Number.isInteger(pageNumber) || pageNumber < 1) return jsonError("invalid_input", "Page numbers start at 1.", 400);
  const repo = await getRepository();
  const document = await repo.getDocument(documentId);
  if (!document || document.userId !== user.data.id) return jsonError("not_found", "That source was not found.", 404);
  const row = await repo.getPage(documentId, pageNumber);
  if (!row) return jsonError("not_found", "That page is not in the extract.", 404);
  return jsonOk({
    documentId,
    title: document.title,
    page: pageNumber,
    pageCount: document.pageCount ?? pageNumber,
    text: row.text,
  });
}
