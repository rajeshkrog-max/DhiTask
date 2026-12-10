/**
 * POST /api/v1/documents/presign
 * Returns a URL the browser can PUT the PDF to.
 * Local dev: HMAC URL on this app. R2: a real presigned PUT.
 * The client still calls /documents/upload for the simple path; this exists
 * so a production client can upload bytes straight to the bucket.
 */
import { connection } from "next/server";
import { z } from "zod";

import { requireUser } from "@/server/auth/session";
import { jsonError, parseBody, readJson, respond } from "@/server/http";
import { getStorage } from "@/storage";


const schema = z.object({
  filename: z.string().min(1).max(180),
  contentType: z.string().min(1).max(120).optional().default("application/pdf"),
});

export async function POST(request: Request) {
  await connection();
  const user = await requireUser();
  if (!user.ok) return respond(user);
  const parsed = parseBody(schema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  const storageKey = `uploads/${user.data.id}/${crypto.randomUUID()}-${parsed.data.filename.replace(/[^\w.-]+/g, "_")}`;
  const signed = await getStorage().signedPutUrl(storageKey, parsed.data.contentType);
  return respond({ ok: true, data: signed });
}
