/**
 * GET /api/v1/documents/:documentId/file — the original PDF for a document the student owns.
 */
import { connection } from "next/server";

import { getRepository } from "@/db";
import { requireUser } from "@/server/auth/session";
import { jsonError, respond } from "@/server/http";
import { getStorage } from "@/storage";


export async function GET(_request: Request, context: { params: Promise<{ documentId: string }> }) {
  await connection();
  const user = await requireUser();
  if (!user.ok) return respond(user);
  const { documentId } = await context.params;
  const repo = await getRepository();
  const document = await repo.getDocument(documentId);
  if (!document || document.userId !== user.data.id) return jsonError("not_found", "That file was not found.", 404);
  const bytes = await getStorage().get(document.storageKey);
  if (!bytes) return jsonError("not_found", "That file is not in storage yet.", 404);
  return new Response(Buffer.from(bytes), {
    headers: { "content-type": document.mimeType || "application/pdf", "content-disposition": "inline" },
  });
}
