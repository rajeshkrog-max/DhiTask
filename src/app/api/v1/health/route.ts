/**
 * Liveness probe. Reports that the process is up and that Postgres and
 * auth are intentionally not connected in this milestone. No secrets.
 */
import { NextResponse } from "next/server";

import type { ApiSuccess, HealthDTO } from "@/types/api";

export function GET() {
  const body: ApiSuccess<HealthDTO> = {
    ok: true,
    data: {
      service: "dhirise",
      database: "not_connected",
      auth: "not_connected",
    },
  };
  return NextResponse.json(body);
}
