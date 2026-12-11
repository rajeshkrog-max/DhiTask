/** GET /api/v1/leaderboard — Bronze league with the student's live XP. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getLeaderboard } from "@/server/services/board";


export async function GET() {
  await connection();
  return withUser((user) => getLeaderboard(user.id));
}
