/**
 * POST /api/v1/dhi/chat
 * Server-sent events. Each `data:` line is `{ delta }` and the last line is
 * `{ done: true, message }` with citations and the Pro-answer counter.
 * The model is used when a key is set; otherwise the page-grounded tutor writes the reply,
 * then this route still streams it so the client has one reader.
 */
import { connection } from "next/server";

import { requireUser } from "@/server/auth/session";
import { jsonError, parseBody, readJson, respond } from "@/server/http";
import { sendChat } from "@/server/services/chat";
import { chatSchema } from "@/server/validators";


export async function POST(request: Request) {
  await connection();
  const user = await requireUser();
  if (!user.ok) return respond(user);
  const parsed = parseBody(chatSchema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  const result = await sendChat({ userId: user.data.id, ...parsed.data, warmup: parsed.data.warmup ?? null });
  if (!result.ok) return jsonError(result.code, result.message, result.status);

  const encoder = new TextEncoder();
  const message = result.data;
  const stream = new ReadableStream({
    start(controller) {
      const parts = message.body.split(/(\s+)/);
      for (const part of parts) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: part })}\n\n`));
      }
      controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true, message })}\n\n`));
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-transform",
    },
  });
}
