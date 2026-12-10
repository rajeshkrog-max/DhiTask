/**
 * PUT /api/v1/storage/local-put?key&exp&token
 * The local presigned upload target. Rejects a bad or expired HMAC.
 * R2 uploads never hit this route.
 */
import { connection } from "next/server";

import { jsonError, jsonOk } from "@/server/http";
import { getStorage } from "@/storage";
import { verifyStorageToken } from "@/storage/sign";


export async function PUT(request: Request) {
  await connection();
  const url = new URL(request.url);
  const key = url.searchParams.get("key") ?? "";
  const exp = Number(url.searchParams.get("exp") ?? "0");
  const token = url.searchParams.get("token") ?? "";
  if (!key || !verifyStorageToken(key, exp, token)) return jsonError("unauthorized", "That upload link has expired.", 401);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) return jsonError("invalid_input", "The upload was empty.", 400);
  await getStorage().put(key, bytes, request.headers.get("content-type") ?? "application/pdf");
  return jsonOk({ storageKey: key });
}
