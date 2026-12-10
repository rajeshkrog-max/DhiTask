/**
 * GET /api/v1/storage/local-get?key — stream a stored PDF.
 * Only keys under the local blob directory resolve. Missing keys are 404.
 */
import { connection } from "next/server";

import { jsonError } from "@/server/http";
import { getStorage } from "@/storage";


export async function GET(request: Request) {
  await connection();
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!key) return jsonError("invalid_input", "Missing storage key.", 400);
  const bytes = await getStorage().get(key);
  if (!bytes) return jsonError("not_found", "That file is not in storage.", 404);
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": "inline",
      "cache-control": "private, max-age=60",
    },
  });
}
