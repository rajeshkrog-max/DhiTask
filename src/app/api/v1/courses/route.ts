/**
 * GET  /api/v1/courses — cards for the student's courses.
 * POST /api/v1/courses — create an empty course (the PDF upload route is the usual door).
 */
import { connection } from "next/server";

import { dhiriseApi } from "@/server/dhirise-api";
import { withUser } from "@/server/guard";
import { jsonError, parseBody, readJson, respond } from "@/server/http";
import { listCourseCards } from "@/server/services/workspace";
import { createCourseSchema } from "@/server/validators";


export async function GET() {
  await connection();
  return withUser((user) => listCourseCards(user.id));
}

export async function POST(request: Request) {
  await connection();
  const parsed = parseBody(createCourseSchema, await readJson(request));
  if (!parsed.ok) return jsonError("invalid_input", parsed.message, 400);
  return respond(await dhiriseApi.createCourse(parsed.data));
}
