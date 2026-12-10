/** GET /api/v1/mastery — decayed score per concept. */
import { connection } from "next/server";

import { dhiriseApi } from "@/server/dhirise-api";
import { respond } from "@/server/http";


export async function GET() {
  await connection();
  return respond(await dhiriseApi.getMastery());
}
