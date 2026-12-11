/**
 * The ingestion pipeline as one function, with no database or storage.
 *
 * Used by the upload service (which then saves the result) and by the eval
 * runner (eval/, which scores it). Keeping one code path means the test set
 * measures exactly what students get.
 *
 * Steps: text layer → OCR for image-only and garbled pages → AI course builder →
 * quality gate. Returns the pages, the built course (or null when the caller
 * should use the rule-based builder) and a BuildReport for the quality numbers.
 */
import "server-only";

import { aiConfigured } from "@/server/ai/client";
import { buildCourseWithAi, type BuiltCourse } from "@/server/ai/course-builder";
import { runQualityGate, type GateReport } from "@/server/ai/quality-gate";
import { MIN_TEXT_CHARS, transcribePages } from "@/server/ai/ocr";
import { extractPdfPages } from "@/server/pdf/parse";
import { textQuality } from "@/server/pdf/text-quality";

export type BuildReport = {
  version: 1;
  builtWith: "ai" | "rules";
  model: string | null;
  pageCount: number;
  imagePages: number;
  /** Pages with a text layer that extracted as garbage (sent to OCR). */
  garbledPages: number;
  ocrPages: number;
  textChars: number;
  topics: number;
  questions: number;
  gate: GateReport | null;
  durationMs: number;
  createdAt: string;
};

export type IngestResult =
  | { ok: true; pages: { page: number; text: string }[]; built: BuiltCourse | null; report: BuildReport }
  | { ok: false; reason: "unreadable" | "no_text" | "scan_needs_ai" };

export function modelName(): string | null {
  if (!aiConfigured()) return null;
  return process.env.AI_INGEST_MODEL || process.env.OPENROUTER_MODEL || process.env.OPENAI_MODEL || "gpt-4o-mini";
}

export async function ingestPdf(bytes: Uint8Array, examTrack: string): Promise<IngestResult> {
  const started = Date.now();
  let pages: { page: number; text: string }[];
  try {
    pages = await extractPdfPages(bytes);
  } catch {
    return { ok: false, reason: "unreadable" };
  }

  // Image-only pages (scans, handwriting) and pages whose text layer is garbled
  // (e.g. Hindi with vowel signs out of order) are read by the vision model.
  const imagePages = pages.filter((page) => page.text.trim().length < MIN_TEXT_CHARS).map((page) => page.page);
  const garbledPages = pages.filter((page) => page.text.trim().length >= MIN_TEXT_CHARS && !textQuality(page.text).ok).map((page) => page.page);
  let ocrPages = 0;
  const toRead = [...imagePages, ...garbledPages].sort((a, b) => a - b);
  if (toRead.length > 0 && aiConfigured()) {
    const read = await transcribePages(bytes, toRead);
    ocrPages = read.size;
    pages = pages.map((page) => (read.has(page.page) ? { page: page.page, text: read.get(page.page)! } : page));
  }

  const textChars = pages.reduce((sum, page) => sum + page.text.trim().length, 0);
  if (textChars < 40) return { ok: false, reason: aiConfigured() ? "no_text" : "scan_needs_ai" };

  let built = await buildCourseWithAi(pages, examTrack).catch(() => null);
  let gate: GateReport | null = null;
  if (built) {
    const pageText = new Map(pages.map((page) => [page.page, page.text]));
    const gated = await runQualityGate(built.topics, pageText, examTrack);
    built = { ...built, topics: gated.topics };
    gate = gated.report;
  }

  return {
    ok: true,
    pages,
    built,
    report: {
      version: 1,
      builtWith: built ? "ai" : "rules",
      model: built ? modelName() : null,
      pageCount: pages.length,
      imagePages: imagePages.length,
      garbledPages: garbledPages.length,
      ocrPages,
      textChars,
      topics: built?.topics.length ?? 0,
      questions: built?.topics.reduce((sum, topic) => sum + topic.questions.length, 0) ?? 0,
      gate,
      durationMs: Date.now() - started,
      createdAt: new Date().toISOString(),
    },
  };
}
