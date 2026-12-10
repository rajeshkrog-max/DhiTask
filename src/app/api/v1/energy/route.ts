/** GET /api/v1/energy — materials still allowed today. Studying does not spend this. */
import { connection } from "next/server";

import { dhiriseApi } from "@/server/dhirise-api";
import { respond } from "@/server/http";


export async function GET() {
  await connection();
  return respond(await dhiriseApi.getEnergy());
}
