/** POST /api/v1/documents — metadata-only document (Milestone 1 contract). */
import { connection } from "next/server";
import { z } from "zod";

import { dhiriseApi } from "@/server/dhirise-api";
import { jsonError, parseBody, readJson, respond } from "@/server/http";


const schema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(1).max(160),
  source: z.enum(["pdf", "ncert", "notes"]),
});

export async function POST(request: Request) {
  await connection();
  const parsed = parseBody(schema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return respond(await dhiriseApi.createDocument(parsed.data));
}
