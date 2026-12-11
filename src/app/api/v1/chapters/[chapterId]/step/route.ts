/** POST /api/v1/chapters/:id/step { conceptId, step: learn|cards|test } — href to start that step. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { jsonError } from "@/server/http";
import { openStep } from "@/server/services/chapters";

export async function POST(request: Request, context: { params: Promise<{ chapterId: string }> }) {
  await connection();
  const { chapterId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { conceptId?: unknown; step?: unknown };
  if (typeof body.conceptId !== "string" || !["learn", "cards", "test"].includes(String(body.step))) {
    return jsonError("invalid_input", "Pick a topic and a step.", 400);
  }
  return withUser((user) => openStep(user.id, chapterId, body.conceptId as string, body.step as "learn" | "cards" | "test"));
}
