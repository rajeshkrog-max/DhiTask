/** GET /api/v1/notes — prepared chapters (milestone reached) with personal notes. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { listPreparedChapters } from "@/server/services/notes";

export async function GET() {
  await connection();
  return withUser((user) => listPreparedChapters(user.id));
}
