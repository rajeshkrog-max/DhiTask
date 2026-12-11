/** POST /api/v1/chapters { subject, title } — a planned chapter with no notes yet. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { createChapter } from "@/server/services/chapters";

export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => ({}))) as { subject?: unknown; title?: unknown };
  return withUser((user) => createChapter({ userId: user.id, subject: String(body.subject ?? ""), title: String(body.title ?? "") }));
}
