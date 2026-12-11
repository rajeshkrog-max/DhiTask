/**
 * HTTP helpers for `/api/v1` route handlers.
 *
 * Responsibility: the JSON envelope (`{ ok: true, data }` / `{ ok: false, error }`)
 * and Zod parsing. Routes stay thin: parse, call a service, map the result.
 * `connection()` is called by each handler so Next.js does not prerender a
 * handler that reads the JSON database.
 */
import { NextResponse } from "next/server";
import type { ZodType } from "zod";

import type { ApiErrorCode, ApiResult } from "@/types/api";

export function jsonOk<T>(data: T, status = 200): NextResponse<ApiResult<T>> {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(code: ApiErrorCode, message: string, status: number): NextResponse {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function parseBody<T>(schema: ZodType<T>, value: unknown): { ok: true; data: T } | { ok: false; message: string } {
  const result = schema.safeParse(value);
  if (!result.success) {
    const message = result.error.issues
      .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
      .join("; ");
    return { ok: false, message: message || "Invalid input." };
  }
  return { ok: true, data: result.data };
}

export type ServiceFail = { ok: false; code: ApiErrorCode; message: string; status: number };
export type ServiceOk<T> = { ok: true; data: T };
export type ServiceResult<T> = ServiceOk<T> | ServiceFail;

export function fail(code: ApiErrorCode, message: string, status: number): ServiceFail {
  return { ok: false, code, message, status };
}

export function respond<T>(result: ServiceResult<T> | ApiResult<T>): NextResponse {
  if (!result.ok) {
    if ("status" in result) return jsonError(result.code, result.message, result.status);
    const status = result.error.code === "unauthorized" ? 401 : result.error.code === "not_found" ? 404 : 400;
    return jsonError(result.error.code, result.error.message, status);
  }
  return jsonOk(result.data);
}
