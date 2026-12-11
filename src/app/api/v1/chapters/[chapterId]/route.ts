/**
 * GET /api/v1/chapters/:id — the chapter page (topics, steps, strong/weak, milestone).
 * PATCH /api/v1/chapters/:id { subject?, title? } — move or rename.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { fail, type ServiceResult } from "@/server/http";
import { getChapter, moveChapter, renameChapter } from "@/server/services/chapters";

type Context = { params: Promise<{ chapterId: string }> };

export async function GET(_request: Request, context: Context) {
  await connection();
  const { chapterId } = await context.params;
  return withUser((user) => getChapter(user.id, chapterId));
}

export async function PATCH(request: Request, context: Context) {
  await connection();
  const { chapterId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { subject?: unknown; title?: unknown };
  return withUser(async (user): Promise<ServiceResult<{ subject?: string; title?: string }>> => {
    if (typeof body.subject === "string") {
      const moved = await moveChapter(user.id, chapterId, body.subject);
      if (!moved.ok || typeof body.title !== "string") return moved;
    }
    if (typeof body.title === "string") return renameChapter(user.id, chapterId, body.title);
    return fail("invalid_input", "Nothing to change.", 400);
  });
}
