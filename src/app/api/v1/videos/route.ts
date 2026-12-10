/**
 * GET  /api/v1/videos — the monthly free preview and how many are left.
 * POST /api/v1/videos — mark the free preview watched.
 */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { getVideos, watchVideoPreview } from "@/server/services/board";


export async function GET() {
  await connection();
  return withUser((user) => getVideos(user.id));
}

export async function POST() {
  await connection();
  return withUser((user) => watchVideoPreview(user.id));
}
