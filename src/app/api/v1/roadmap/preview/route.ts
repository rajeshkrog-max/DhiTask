/** POST /api/v1/roadmap/preview — the plan Dhi would make, without saving (for adjusting). */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { previewRoadmap } from "@/server/services/roadmap";

export async function POST(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as unknown;
  return withUser((user) => previewRoadmap(user.id, body));
}
