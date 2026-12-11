/**
 * One small client for every AI call DHIRISE makes on the server.
 *
 * Responsibility: talk to OpenRouter (when OPENROUTER_API_KEY is set) or
 * OpenAI (OPENAI_API_KEY) through the Chat Completions API, ask for a JSON
 * object, and hand back the parsed value. Callers validate the shape
 * themselves (see course-schema.ts) — this file never trusts the model.
 *
 * - `aiConfigured()` says whether any key is present.
 * - `callJson()` sends text and, optionally, a PDF file part (used for OCR of
 *   scanned or handwritten pages). It retries once on 429/5xx/timeouts.
 *
 * OPENAI_BASE_URL points the OpenAI path at a compatible endpoint (Azure
 * OpenAI, a proxy, or a local test server); default https://api.openai.com/v1.
 *
 * Models: AI_INGEST_MODEL overrides the model for course building and OCR;
 * otherwise OPENROUTER_MODEL / OPENAI_MODEL, then gpt-4o-mini. The model must
 * accept PDF file input for OCR (gpt-4o-mini and gpt-4o do).
 */
import "server-only";

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "file"; file: { filename: string; file_data: string } };

type Provider = { url: string; key: string; model: string };

function provider(): Provider | null {
  const openrouter = process.env.OPENROUTER_API_KEY;
  const openai = process.env.OPENAI_API_KEY;
  const override = process.env.AI_INGEST_MODEL;
  if (openrouter) {
    return {
      url: "https://openrouter.ai/api/v1/chat/completions",
      key: openrouter,
      model: override || process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
    };
  }
  if (openai) {
    return {
      url: `${(process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "")}/chat/completions`,
      key: openai,
      model: override || process.env.OPENAI_MODEL || "gpt-4o-mini",
    };
  }
  return null;
}

export function aiConfigured(): boolean {
  return provider() !== null;
}

export class AiError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = "AiError";
  }
}

async function once(input: { system: string; parts: ContentPart[]; timeoutMs: number; maxTokens: number }): Promise<unknown> {
  const config = provider();
  if (!config) throw new AiError("No AI key configured", false);
  let response: Response;
  try {
    response = await fetch(config.url, {
      method: "POST",
      headers: { authorization: `Bearer ${config.key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        temperature: 0.2,
        max_tokens: input.maxTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.parts },
        ],
      }),
      signal: AbortSignal.timeout(input.timeoutMs),
    });
  } catch (reason) {
    throw new AiError(reason instanceof Error ? reason.message : "AI request failed", true);
  }
  if (!response.ok) {
    throw new AiError(`AI request failed with ${response.status}`, response.status === 429 || response.status >= 500);
  }
  const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  const content = payload.choices?.[0]?.message?.content ?? "";
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end <= start) throw new AiError("AI reply was not JSON", true);
  try {
    return JSON.parse(content.slice(start, end + 1)) as unknown;
  } catch {
    throw new AiError("AI reply was not valid JSON", true);
  }
}

/** Ask for a JSON object. Retries once when the failure looks temporary. */
export async function callJson(input: {
  system: string;
  parts: ContentPart[];
  timeoutMs?: number;
  maxTokens?: number;
}): Promise<unknown> {
  const request = { system: input.system, parts: input.parts, timeoutMs: input.timeoutMs ?? 90_000, maxTokens: input.maxTokens ?? 6000 };
  try {
    return await once(request);
  } catch (reason) {
    if (reason instanceof AiError && reason.retryable) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return once(request);
    }
    throw reason;
  }
}

/** Run async jobs with a fixed number in flight, keeping result order. */
export async function mapLimit<T, R>(items: T[], limit: number, job: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await job(items[index]!, index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return results;
}
