/**
 * GET /api/v1/me — the signed-in student, energy, streak, and XP.
 * In local demo mode this is Rajesh, with no cookie required.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getMe } from "@/server/services/workspace";


export async function GET() {
  await connection();
  return withUser(async () => getMe());
}
