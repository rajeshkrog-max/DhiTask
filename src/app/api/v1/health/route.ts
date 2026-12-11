/**
 * Liveness probe.
 *
 * Reports which database adapter and which auth mode this process will use.
 * It does not open Postgres and does not return secrets.
 * `json` + `demo` is the zero-config local mode.
 */
import { connection } from "next/server";

import { isDatabaseConfigured } from "@/db";
import { isBetterAuthConfigured } from "@/server/auth/better-auth";
import { jsonOk } from "@/server/http";
import type { HealthDTO } from "@/types/api";


export async function GET() {
  await connection();
  const data: HealthDTO = {
    service: "dhirise",
    database: isDatabaseConfigured() ? "postgres" : "json",
    auth: isBetterAuthConfigured() ? "better-auth" : "demo",
  };
  return jsonOk(data);
}
