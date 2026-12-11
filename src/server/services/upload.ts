/**
 * PDF upload.
 *
 * Responsibility: store the original file, extract page text, and turn the
 * pages into a course of concepts plus a check-question bank.
 *
 * Pipeline (see docs/AI_ARCHITECTURE.md):
 * 1. Text layer from the PDF (unpdf).
 * 2. Pages with no text (scans, photos, handwriting) are transcribed by a
 *    vision model when an AI key is set (server/ai/ocr.ts).
 * 3. The AI course builder groups the pages into topics with exam-style
 *    questions and common misconceptions (server/ai/course-builder.ts).
 *    Without a key, or if every AI call fails, the rule-based extractor
 *    builds the course instead, so an upload never fails because of the AI.
 * Uploading does not spend energy.
 *
 * Input: PDF bytes, exam track, exam date, optional title.
 * Output: the new course id and how many concepts were found.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import { kolkataDate } from "@/lib/dates";
import type { ExamTrack } from "@/db/records";
import { aiConfigured } from "@/server/ai/client";
import { buildCourseWithAi } from "@/server/ai/course-builder";
import type { BuiltQuestion } from "@/server/ai/course-schema";
import { MIN_TEXT_CHARS, transcribePages } from "@/server/ai/ocr";
import { extractConceptsFromPages } from "@/server/pdf/concepts";
import { extractPdfPages } from "@/server/pdf/parse";
import { questionsFromConcepts } from "@/server/pdf/questions";
import { fail, type ServiceResult } from "@/server/http";
import { getStorage } from "@/storage";

const MAX_BYTES = 12 * 1024 * 1024;

export async function uploadPdf(input: {
  userId: string;
  fileName: string;
  bytes: Uint8Array;
  examTrack: ExamTrack;
  examDate: string;
  title?: string;
}): Promise<ServiceResult<{ courseId: string; documentId: string; conceptCount: number; pageCount: number; builtWith: "ai" | "rules"; ocrPages: number }>> {
  if (input.bytes.byteLength === 0) return fail("invalid_input", "Choose a PDF to upload.", 400);
  if (input.bytes.byteLength > MAX_BYTES) return fail("invalid_input", "PDFs need to be 12 MB or smaller.", 400);
  if (!input.fileName.toLowerCase().endsWith(".pdf")) return fail("invalid_input", "Upload a .pdf file.", 400);
  if (input.examDate < kolkataDate()) return fail("invalid_input", "Pick an exam date that is still ahead.", 400);

  // 1. Text layer.
  let pages: { page: number; text: string }[];
  try {
    pages = await extractPdfPages(input.bytes);
  } catch {
    return fail("invalid_input", "Dhi could not open that PDF.", 400);
  }

  // 2. Pages with no text layer (scans, photos, handwriting) are read by a vision model.
  let ocrPages = 0;
  const imagePages = pages.filter((page) => page.text.trim().length < MIN_TEXT_CHARS).map((page) => page.page);
  if (imagePages.length > 0 && aiConfigured()) {
    const read = await transcribePages(input.bytes, imagePages);
    ocrPages = read.size;
    pages = pages.map((page) => (read.has(page.page) ? { page: page.page, text: read.get(page.page)! } : page));
  }

  const textLength = pages.reduce((sum, page) => sum + page.text.trim().length, 0);
  if (textLength < 40) {
    return fail(
      "invalid_input",
      aiConfigured()
        ? "Dhi could not read this PDF, even as a scan. Try clearer photos or a sharper scan."
        : "This looks like a scanned or handwritten PDF. Dhi needs an AI key to read those. Ask your admin, or upload a typed PDF.",
      400,
    );
  }

  // 3. Course: AI builder first (topics, exam-style questions, misconceptions); rules as the fallback.
  const built = await buildCourseWithAi(pages, input.examTrack).catch(() => null);
  const builtWith: "ai" | "rules" = built ? "ai" : "rules";
  const drafts = built
    ? built.topics.map((topic) => ({ ...topic }))
    : (await maybeRefine(extractConceptsFromPages(pages))).map((draft) => ({ ...draft, misconceptions: [] as string[], questions: [] as BuiltQuestion[] }));
  if (drafts.length === 0) return fail("invalid_input", "Dhi could not find a topic to teach in this PDF.", 400);

  const repo = await getRepository();
  const storage = getStorage();
  const now = new Date().toISOString();
  const courseId = randomUUID();
  const documentId = randomUUID();
  const fileTitle = (input.title || input.fileName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ")).slice(0, 80);
  const courseTitle = (input.title || built?.title || fileTitle).slice(0, 80);
  const storageKey = `uploads/${input.userId}/${documentId}.pdf`;
  await storage.put(storageKey, input.bytes, "application/pdf");

  await repo.insertCourse({
    id: courseId,
    userId: input.userId,
    title: courseTitle,
    examTrack: input.examTrack,
    subject: built?.subject ?? courseTitle,
    classLevel: null,
    examDate: input.examDate,
    createdAt: now,
    updatedAt: now,
  });
  await repo.insertDocument({
    id: documentId,
    userId: input.userId,
    courseId,
    title: fileTitle,
    source: "pdf",
    storageKey,
    mimeType: "application/pdf",
    pageCount: pages.length,
    status: "ready",
    error: null,
    createdAt: now,
    updatedAt: now,
  });
  await repo.insertPages(
    pages.map((page) => ({
      id: randomUUID(),
      documentId,
      pageNumber: page.page,
      text: page.text,
    })),
  );

  const concepts = drafts.map((draft, index) => ({
    id: randomUUID(),
    documentId,
    courseId,
    parentId: null,
    title: draft.title,
    summary: draft.summary,
    terms: draft.terms,
    misconceptions: draft.misconceptions,
    pageStart: draft.pageStart,
    pageEnd: draft.pageEnd,
    sortOrder: index,
    createdAt: now,
  }));
  await repo.insertConcepts(concepts);

  // AI questions where we have enough; rule-based questions top up thin topics so every topic can be practised.
  const thin = new Set(drafts.map((draft, index) => (draft.questions.length < 2 ? index : -1)).filter((index) => index >= 0));
  const ruleQuestions = questionsFromConcepts(concepts).filter((question) => thin.has(question.conceptIndex));
  const rows = [
    ...drafts.flatMap((draft, conceptIndex) =>
      draft.questions.map((question) => ({ conceptIndex, pool: "both" as const, ...question })),
    ),
    ...ruleQuestions.map((question) => ({ ...question, choiceNotes: null as (string | null)[] | null })),
  ];
  const questions = rows.map((question, index) => {
    const concept = concepts[question.conceptIndex] ?? concepts[0]!;
    return {
      id: randomUUID(),
      conceptId: concept.id,
      materialId: null,
      pool: question.pool,
      format: question.format,
      prompt: question.prompt,
      choices: question.choices,
      answerIndex: question.answerIndex,
      explanation: question.explanation,
      sourcePage: question.sourcePage ?? concept.pageStart,
      choiceNotes: question.choiceNotes,
      sortOrder: index,
    };
  });
  await repo.insertQuestions(questions);

  return { ok: true, data: { courseId, documentId, conceptCount: concepts.length, pageCount: pages.length, builtWith, ocrPages } };
}

async function maybeRefine<T extends { title: string; summary: string }>(concepts: T[]): Promise<T[]> {
  const key = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
  if (!key || concepts.length === 0) return concepts;
  try {
    const openrouter = Boolean(process.env.OPENROUTER_API_KEY);
    const response = await fetch(openrouter ? "https://openrouter.ai/api/v1/chat/completions" : "https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${key}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || process.env.OPENAI_MODEL || (openrouter ? "openai/gpt-4o-mini" : "gpt-4o-mini"),
        temperature: 0,
        messages: [
          {
            role: "system",
            content:
              "You label study topics. Reply with a JSON array of short titles, one per input concept, same length and order. Do not add concepts.",
          },
          {
            role: "user",
            content: JSON.stringify(concepts.map((concept) => concept.summary.slice(0, 280))),
          },
        ],
      }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) return concepts;
    const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = payload.choices?.[0]?.message?.content ?? "";
    const match = content.match(/\[[\s\S]*\]/);
    if (!match) return concepts;
    const titles = JSON.parse(match[0]) as unknown;
    if (!Array.isArray(titles) || titles.length !== concepts.length) return concepts;
    return concepts.map((concept, index) => {
      const title = titles[index];
      return typeof title === "string" && title.trim().length > 2 ? { ...concept, title: title.trim().slice(0, 80) } : concept;
    });
  } catch {
    return concepts;
  }
}
