/**
 * Browser client for `/api/v1`.
 *
 * Responsibility: unwrap the `{ ok, data }` envelope and surface failures as
 * `ApiError`. Chat uses a separate SSE reader because that route streams.
 *
 * Input: a path and a fetch init. Output: the `data` payload.
 * Depends on the API routes only — never the database or storage modules.
 */
"use client";

export class ApiError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

type Envelope<T> = { ok: true; data: T } | { ok: false; error?: { code?: string; message?: string } };

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(path, { ...init, headers });
  const payload = (await response.json()) as Envelope<T>;
  if (!payload.ok) {
    throw new ApiError(payload.error?.code ?? "upstream_failed", payload.error?.message ?? "Request failed.");
  }
  return payload.data;
}

export type ChatDone = {
  id: string;
  role: "student" | "dhi";
  body: string;
  citations: { documentId: string; page: number; quote?: string; label?: string }[];
  pro: boolean;
  proAnswers: { remaining: number; limit: number };
};

export async function streamChat(
  body: { sessionId: string; body: string; language?: "english" | "hinglish"; warmup?: { correct: number; total: number } | null },
  onDelta: (delta: string) => void,
): Promise<ChatDone> {
  const response = await fetch("/api/v1/dhi/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok || !response.body) {
    const payload = (await response.json().catch(() => null)) as Envelope<never> | null;
    throw new ApiError(payload && !payload.ok ? payload.error?.code ?? "upstream_failed" : "upstream_failed", payload && !payload.ok ? payload.error?.message ?? "Dhi could not answer." : "Dhi could not answer.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let done: ChatDone | null = null;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    buffer += decoder.decode(chunk.value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";
    for (const frame of frames) {
      const line = frame.split("\n").find((item) => item.startsWith("data: "));
      if (!line) continue;
      const event = JSON.parse(line.slice(6)) as { delta?: string; done?: boolean; message?: ChatDone };
      if (event.delta) onDelta(event.delta);
      if (event.done && event.message) done = event.message;
    }
  }
  if (!done) throw new ApiError("upstream_failed", "Dhi's reply ended early.");
  return done;
}

export function announce(message: string) {
  window.dispatchEvent(new CustomEvent("dhirise:toast", { detail: message }));
}

export function refreshShell() {
  window.dispatchEvent(new Event("dhirise:refresh"));
}
