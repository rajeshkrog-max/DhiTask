/** GET /api/v1/samples — ready chapters a student can try Dhi on. */
import { connection } from "next/server";

import { withUser } from "@/server/guard";
import { sampleList } from "@/server/services/chapters";

export async function GET() {
  await connection();
  return withUser(async () => ({ ok: true as const, data: sampleList() }));
}
