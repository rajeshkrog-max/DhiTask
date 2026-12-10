/**
 * POST /api/v1/dhi/sessions/:id/messages — non-streaming Dhi reply (same engine as /dhi/chat).
 */
import { connection } from "next/server";
import { z } from "zod";

import { dhiriseApi } from "@/server/dhirise-api";
import { jsonError, parseBody, readJson, respond } from "@/server/http";


const schema = z.object({ body: z.string().trim().min(1).max(4000) });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await context.params;
  const parsed = parseBody(schema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return respond(await dhiriseApi.sendDhiMessage({ sessionId: id, body: parsed.data.body }));
}
