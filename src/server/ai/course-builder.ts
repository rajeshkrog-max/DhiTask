/**
 * AI course builder: turns a student's pages into topics, exam-style
 * questions and common misconceptions.
 *
 * Responsibility: split the page text into batches that fit one model call,
 * ask the model for topics grouped by meaning (not by every heading), then
 * validate and merge the replies (course-schema.ts). Returns null when no
 * key is configured or every batch failed, so the caller falls back to the
 * rule-based extractor and an upload never breaks because of the AI.
 *
 * Works for any material a student uploads: NCERT chapters, coaching
 * modules, question banks, typed or handwritten notes (after OCR), English,
 * Hindi or a mix. Only facts on the pages are used; every question names the
 * page that supports it.
 *
 * Cost control: AI_PAGE_LIMIT pages per upload, ~16k characters per batch,
 * three batches in flight. Pages beyond the limit are left to the caller.
 */
import "server-only";

import { aiConfigured, callJson, mapLimit } from "@/server/ai/client";
import { mergeTopics, parseBatch, type BuiltTopic } from "@/server/ai/course-schema";

export const AI_PAGE_LIMIT = 200;
const BATCH_CHARS = 16_000;
const BATCH_PAGES = 14;

const EXAM_STYLE: Record<string, string> = {
  neet: "NEET: single-correct MCQs that test understanding, like NTA papers. Assertion-style is fine.",
  jee: "JEE Main: single-correct conceptual MCQs; numeric reasoning where the notes support it.",
  cbse: "CBSE board: clear MCQs and true/false that a class 9-12 student would see in a board paper.",
  icse: "ICSE board: clear MCQs and true/false in ICSE style.",
  upsc: "UPSC prelims: statement-based MCQs ('Which of the statements is correct?') with careful distractors.",
  university: "University: conceptual MCQs that check understanding, not memorised wording.",
};

function systemPrompt(examTrack: string): string {
  return `You are an expert Indian teacher building a study course from a student's own material for DHIRISE, an exam-prep app.
The material can be an NCERT chapter, coaching module, question bank, or the student's typed or handwritten notes (handwriting was transcribed; ignore [unclear] words). It can be in English, Hindi or a mix.

Return JSON only, in this shape:
{"course":{"title":"short course title","subject":"subject name"},
 "topics":[{"title":"...","summary":"...","pageStart":1,"pageEnd":2,"terms":["..."],"misconceptions":["..."],
   "questions":[{"format":"mcq","prompt":"...","choices":["...","...","...","..."],"answerIndex":0,"explanation":"...","sourcePage":1,"choiceNotes":[null,"...","...","..."]}]}]}

TOPICS
- One topic per distinct process, stage or idea a student can learn in 15-30 minutes (e.g. "Light reactions" and "Calvin cycle" are two topics, not one).
- Merge only true duplicates: "X" with "X - step by step", "X (contd.)" and tables about X.
- Short notes of 1-3 pages usually give 3-5 topics; a full chapter gives 6-12. Never put everything into one topic unless the material truly covers a single idea.
- Skip non-study content: covers, index, preface, author details, advertisements, answer-key pages.
- title: 2-6 words, as a textbook would name it. summary: 2-4 simple sentences using only facts from the pages.
- pageStart/pageEnd: the page numbers shown as "=== Page N ===".
- terms: up to 8 key terms exactly as written in the material.
- misconceptions: 2-4 common student mistakes about this topic, written as the wrong belief (e.g. "Thinks the oxygen released comes from CO2").

QUESTIONS (4-6 per topic)
- Exam style: ${EXAM_STYLE[examTrack] ?? EXAM_STYLE.university}
- Mostly "mcq" with exactly 4 choices; at most one "true_false" per topic with choices ["True","False"].
- Test understanding and application, not page layout, headings or who wrote the notes.
- The correct answer must be supported by the pages; sourcePage is the page that supports it; explanation says why in 1-2 sentences.
- Wrong choices must be plausible and come from real confusions (use the misconceptions). Never use "all of the above" or "none of the above".
- Every choice must mean something different. Two choices that say the same thing in a different order (e.g. the same equation with terms swapped) are not allowed.
- explanation: start with the correct answer ("Correct: ..."), then why in 1-2 sentences.
- Write chemical formulas with Unicode subscripts (CO₂, H₂O, C₆H₁₂O₆, NADPH) and use → for reactions.
- choiceNotes: one entry per choice. null for the correct choice; for each wrong choice, the misunderstanding it reveals in under 20 words.
- If the material is a question bank, adapt its questions but keep only those whose answers the pages support.

LANGUAGE
- Write in the language of the material. If it mixes Hindi and English, write in simple English and keep key terms as written.

If the pages hold no study content or are unreadable, return {"course":null,"topics":[]}.`;
}

export type PageText = { page: number; text: string };

export function batchPages(pages: PageText[]): PageText[][] {
  const batches: PageText[][] = [];
  let current: PageText[] = [];
  let size = 0;
  for (const page of pages) {
    const length = page.text.length;
    if (current.length > 0 && (size + length > BATCH_CHARS || current.length >= BATCH_PAGES)) {
      batches.push(current);
      current = [];
      size = 0;
    }
    current.push({ page: page.page, text: page.text.slice(0, BATCH_CHARS) });
    size += Math.min(length, BATCH_CHARS);
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

export type BuiltCourse = { title: string | null; subject: string | null; topics: BuiltTopic[] };

export async function buildCourseWithAi(pages: PageText[], examTrack: string): Promise<BuiltCourse | null> {
  if (!aiConfigured()) return null;
  const usable = pages.filter((page) => page.text.trim().length > 0).slice(0, AI_PAGE_LIMIT);
  if (usable.length === 0) return null;

  let title: string | null = null;
  let subject: string | null = null;
  let anyReply = false;

  const batches = batchPages(usable);
  const parsed = await mapLimit(batches, 3, async (batch, index) => {
    const range = { min: batch[0]!.page, max: batch[batch.length - 1]!.page };
    const body = batch.map((page) => `=== Page ${page.page} ===\n${page.text}`).join("\n\n");
    try {
      const reply = await callJson({
        system: systemPrompt(examTrack),
        parts: [{ type: "text", text: `Pages ${range.min}-${range.max} of ${pages.length}.\n\n${body}` }],
        maxTokens: 9000,
      });
      anyReply = true;
      if (index === 0) {
        const course = (reply as { course?: { title?: unknown; subject?: unknown } | null }).course;
        if (course && typeof course.title === "string" && course.title.trim().length >= 3) title = course.title.trim().slice(0, 80);
        if (course && typeof course.subject === "string" && course.subject.trim().length >= 2) subject = course.subject.trim().slice(0, 60);
      }
      return parseBatch(reply, range);
    } catch {
      return [];
    }
  });

  if (!anyReply) return null;
  let topics = mergeTopics(parsed);
  if (topics.length === 0) return null;

  // Safety net: a model sometimes lumps short notes into one topic. For a single-batch
  // upload with clearly more material than one idea, ask once more with the expected count.
  const expected = expectedTopics(usable);
  if (batches.length === 1 && topics.length < expected) {
    const batch = batches[0]!;
    const range = { min: batch[0]!.page, max: batch[batch.length - 1]!.page };
    const body = batch.map((page) => `=== Page ${page.page} ===\n${page.text}`).join("\n\n");
    try {
      const retry = await callJson({
        system: systemPrompt(examTrack),
        parts: [
          {
            type: "text",
            text: `Pages ${range.min}-${range.max} of ${pages.length}. Split this material into at least ${expected} topics, one per distinct process or idea.\n\n${body}`,
          },
        ],
        maxTokens: 9000,
      });
      const split = mergeTopics([parseBatch(retry, range)]);
      if (split.length > topics.length) topics = split;
    } catch {
      /* keep the first result */
    }
  }
  return { title, subject, topics };
}

/** Rough topic count to expect: about one per 900 characters (a short-notes section), at most 5 for one batch. Tiny notes expect 1. */
export function expectedTopics(pages: PageText[]): number {
  const chars = pages.reduce((sum, page) => sum + page.text.trim().length, 0);
  return Math.max(1, Math.min(5, Math.round(chars / 900)));
}
