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
 * Where it lands (docs/PRODUCT_FLOW.md): with `courseId`, the file is added
 * to that chapter (several files per chapter: NCERT, coaching notes, a
 * handwritten scan). Without it, a new chapter is created in the subject the
 * student picked, or the subject Dhi detects (AI or keywords), so files are
 * never mixed between subjects. The same PDF uploaded twice by one student
 * returns the chapter it is already in.
 *
 * Input: PDF bytes, exam track, exam date, optional title, subject, courseId.
 * Output: the chapter id and how many topics were found.
 */
import "server-only";

import { createHash, randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import { kolkataDate } from "@/lib/dates";
import type { ExamTrack } from "@/db/records";
import { formatChem } from "@/lib/chem";
import { canonicalSubject, guessSubject } from "@/lib/subjects";
import { replanChapterInPlace } from "@/server/services/roadmap";
import type { BuiltQuestion } from "@/server/ai/course-schema";
import { ingestPdf } from "@/server/ai/ingest";
import { extractConceptsFromPages } from "@/server/pdf/concepts";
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
  /** Subject chosen by the student; otherwise detected. */
  subject?: string;
  /** Add this file to an existing chapter instead of creating one. */
  courseId?: string;
}): Promise<ServiceResult<{ courseId: string; documentId: string; conceptCount: number; pageCount: number; builtWith: "ai" | "rules"; ocrPages: number; subject: string; duplicate: boolean }>> {
  if (input.bytes.byteLength === 0) return fail("invalid_input", "Choose a PDF to upload.", 400);
  if (input.bytes.byteLength > MAX_BYTES) return fail("invalid_input", "PDFs need to be 12 MB or smaller.", 400);
  if (!input.fileName.toLowerCase().endsWith(".pdf")) return fail("invalid_input", "Upload a .pdf file.", 400);
  if (input.examDate < kolkataDate()) return fail("invalid_input", "Pick an exam date that is still ahead.", 400);

  const repo = await getRepository();
  const target = input.courseId ? await repo.getCourse(input.courseId) : null;
  if (input.courseId && (!target || target.userId !== input.userId)) return fail("not_found", "That chapter is not on your account.", 404);

  // Same file twice → point at the chapter it is already in, without re-reading it.
  const contentHash = createHash("sha256").update(input.bytes).digest("hex");
  for (const course of await repo.listCourses(input.userId)) {
    for (const document of await repo.listDocuments(course.id)) {
      if (document.buildReport?.contentHash === contentHash) {
        const concepts = await repo.listConcepts(course.id);
        return {
          ok: true,
          data: { courseId: course.id, documentId: document.id, conceptCount: concepts.length, pageCount: document.pageCount ?? 0, builtWith: "rules", ocrPages: 0, subject: canonicalSubject(course.subject), duplicate: true },
        };
      }
    }
  }

  // Text layer → OCR for image pages → AI course builder → quality gate (server/ai/ingest.ts).
  const ingested = await ingestPdf(input.bytes, input.examTrack);
  if (!ingested.ok) {
    const message = {
      unreadable: "Dhi could not open that PDF.",
      no_text: "Dhi could not read this PDF, even as a scan. Try clearer photos or a sharper scan.",
      scan_needs_ai: "This looks like a scanned or handwritten PDF. Dhi needs an AI key to read those. Ask your admin, or upload a typed PDF.",
    }[ingested.reason];
    return fail("invalid_input", message, 400);
  }
  const { pages, built, report } = ingested;
  const ocrPages = report.ocrPages;
  const builtWith = report.builtWith;

  // Rules are the fallback when there is no key or every AI call failed.
  const drafts = built
    ? built.topics.map((topic) => ({ ...topic }))
    : (await maybeRefine(extractConceptsFromPages(pages))).map((draft) => ({ ...draft, misconceptions: [] as string[], questions: [] as BuiltQuestion[] }));
  if (drafts.length === 0) return fail("invalid_input", "Dhi could not find a topic to teach in this PDF.", 400);

  const storage = getStorage();
  const now = new Date().toISOString();
  const courseId = target?.id ?? randomUUID();
  const documentId = randomUUID();
  const fileTitle = (input.title || input.fileName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ")).slice(0, 80);
  const courseTitle = (input.title || built?.title || fileTitle).slice(0, 80);
  const storageKey = `uploads/${input.userId}/${documentId}.pdf`;
  await storage.put(storageKey, input.bytes, "application/pdf");

  const subject = canonicalSubject(
    target?.subject ?? input.subject ?? built?.subject ?? guessSubject(pages.map((page) => page.text).join(" ")) ?? "General",
  );
  const offset = target ? (await repo.listConcepts(target.id)).length : 0;
  if (!target) {
    await repo.insertCourse({
      id: courseId,
      userId: input.userId,
      title: courseTitle,
      examTrack: input.examTrack,
      subject,
      classLevel: null,
      examDate: input.examDate,
      status: "active",
      sampleId: null,
      createdAt: now,
      updatedAt: now,
    });
  } else {
    // A planned chapter becomes active once it has notes; a prepared one goes back to active for the new topics.
    await repo.updateCourse(target.id, { status: "active", updatedAt: now });
  }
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
    buildReport: { ...report, topics: drafts.length, contentHash },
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
    title: formatChem(draft.title),
    summary: formatChem(draft.summary),
    terms: draft.terms,
    misconceptions: draft.misconceptions,
    pageStart: draft.pageStart,
    pageEnd: draft.pageEnd,
    sortOrder: offset + index,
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
      prompt: formatChem(question.prompt),
      choices: question.format === "mcq" ? question.choices.map(formatChem) : question.choices,
      answerIndex: question.answerIndex,
      explanation: formatChem(question.explanation),
      sourcePage: question.sourcePage ?? concept.pageStart,
      choiceNotes: question.choiceNotes,
      sortOrder: index,
    };
  });
  await repo.insertQuestions(questions);

  // A chapter already on the calendar gets its new topics planned into the same days.
  if (target) await replanChapterInPlace(input.userId, target.id).catch(() => undefined);

  return { ok: true, data: { courseId, documentId, conceptCount: concepts.length, pageCount: pages.length, builtWith, ocrPages, subject, duplicate: false } };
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
