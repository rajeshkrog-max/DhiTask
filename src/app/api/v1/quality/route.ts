/**
 * GET /api/v1/quality?days=30
 * Header: x-quality-token: <QUALITY_DASHBOARD_TOKEN>
 *
 * Aggregated quality numbers for the team's weekly review (docs/QUALITY.md):
 * uploads (AI vs rules, OCR), questions per upload, quality-gate pass rate
 * and top issues, student reports by reason. Counts only, no student data.
 * Returns 404 unless QUALITY_DASHBOARD_TOKEN is set and matches.
 */
import { timingSafeEqual } from "node:crypto";

import { connection } from "next/server";

import { jsonError } from "@/server/http";
import { qualitySummary } from "@/server/services/quality";

function tokenMatches(given: string | null): boolean {
  const expected = process.env.QUALITY_DASHBOARD_TOKEN;
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  await connection();
  if (!tokenMatches(request.headers.get("x-quality-token"))) return jsonError("not_found", "Not found.", 404);
  const days = Math.min(365, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 30));
  return Response.json({ ok: true, data: await qualitySummary(days) });
}
