/**
 * GET /api/v1/me/profile — what Dhi learned in the welcome chat (or null).
 * PUT /api/v1/me/profile — save it. `finished: true` ends the welcome chat;
 * `finished: false` sends the student through it again.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getStudentProfile, saveStudentProfile } from "@/server/services/profile";

export async function GET() {
  await connection();
  return withUser((user) => getStudentProfile(user));
}

export async function PUT(request: Request) {
  await connection();
  const body = (await request.json().catch(() => null)) as unknown;
  return withUser((user) => saveStudentProfile(user, body));
}
