/**
 * Validation and merging for AI-built courses. Pure functions, no network.
 *
 * Responsibility: the model's JSON is untrusted. This file decides what is
 * kept. Every topic and question is checked against the pages it claims to
 * come from; anything malformed is dropped, never "fixed" by guessing.
 *
 * Kept question rules:
 * - MCQ: exactly 4 distinct, non-empty choices; no "all/none of the above"
 *   (answers are re-ordered below, which would break those).
 * - True/false: choices are exactly ["True", "False"].
 * - answerIndex points at a choice; sourcePage is a real page of the batch.
 * - choiceNotes (why a wrong choice is tempting) line up with the choices;
 *   the correct choice's note is always null.
 * - MCQ answers are re-placed with a stable hash so the right answer is not
 *   biased toward one letter (models over-pick "B").
 *
 * Topics from different batches of a long PDF are merged when their
 * normalised titles match ("Calvin Cycle", "Calvin cycle (continued)").
 */
import { z } from "zod";

import { placeAnswer } from "@/server/pdf/questions";

export const TOPIC_CAP = 24;
export const QUESTIONS_PER_TOPIC = 8;

const text = (min: number, max: number) => z.string().trim().min(min).max(max);

const questionSchema = z.object({
  format: z.enum(["mcq", "true_false"]),
  prompt: text(8, 400),
  choices: z.array(text(1, 220)).min(2).max(4),
  answerIndex: z.number().int().min(0).max(3),
  explanation: text(8, 600),
  sourcePage: z.number().int().min(1),
  choiceNotes: z.array(z.string().trim().max(240).nullable()).optional(),
});

const topicSchema = z.object({
  title: text(3, 90),
  summary: text(20, 900),
  pageStart: z.number().int().min(1),
  pageEnd: z.number().int().min(1),
  terms: z.array(text(2, 50)).max(12).default([]),
  misconceptions: z.array(text(8, 240)).max(6).default([]),
  questions: z.array(z.unknown()).max(20).default([]),
});

export type BuiltQuestion = {
  format: "mcq" | "true_false";
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  sourcePage: number;
  choiceNotes: (string | null)[];
};

export type BuiltTopic = {
  title: string;
  summary: string;
  pageStart: number;
  pageEnd: number;
  terms: string[];
  misconceptions: string[];
  questions: BuiltQuestion[];
};

const BANNED_CHOICE = /\b(all|none|both) of (the )?(above|these)\b/i;

export function normaliseTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\((cont(inued)?|contd\.?)\)/g, "")
    .replace(/[–—-]\s*(step by step|steps|overview|introduction|basics|continued)$/g, "")
    .replace(/[^a-z0-9ऀ-ॿ]+/g, " ")
    .trim();
}

export function cleanQuestion(raw: unknown, pages: { min: number; max: number }): BuiltQuestion | null {
  const parsed = questionSchema.safeParse(raw);
  if (!parsed.success) return null;
  const question = parsed.data;
  if (question.sourcePage < pages.min || question.sourcePage > pages.max) return null;

  const choices = question.choices.map((choice) => choice.replace(/^\s*[A-Da-d][).:]\s+/, "").trim());
  if (question.format === "true_false") {
    const lower = choices.map((choice) => choice.toLowerCase());
    if (choices.length !== 2 || lower[0] !== "true" || lower[1] !== "false") return null;
    if (question.answerIndex > 1) return null;
  } else {
    if (choices.length !== 4) return null;
    if (new Set(choices.map((choice) => choice.toLowerCase())).size !== 4) return null;
    if (choices.some((choice) => BANNED_CHOICE.test(choice))) return null;
  }
  if (question.answerIndex >= choices.length) return null;

  const notes = choices.map((_, index) => {
    if (index === question.answerIndex) return null;
    const note = question.choiceNotes?.[index];
    return note && note.length >= 4 ? note : null;
  });

  if (question.format === "true_false") {
    return { ...question, choices: ["True", "False"], choiceNotes: notes };
  }

  // Re-place the answer; carry each choice's note with it.
  const right = choices[question.answerIndex]!;
  const wrong = choices.map((choice, index) => ({ choice, note: notes[index] ?? null })).filter((_, index) => index !== question.answerIndex);
  const placed = placeAnswer(right, wrong.map((item) => item.choice), `${question.prompt}|${right}`);
  const placedNotes = placed.choices.map((choice) => (choice === right ? null : (wrong.find((item) => item.choice === choice)?.note ?? null)));
  return { ...question, choices: placed.choices, answerIndex: placed.answerIndex, choiceNotes: placedNotes };
}

/** Validate one batch reply. `pages` is the inclusive page range sent in that batch. */
export function parseBatch(raw: unknown, pages: { min: number; max: number }): BuiltTopic[] {
  const topics = (raw as { topics?: unknown })?.topics;
  if (!Array.isArray(topics)) return [];
  const kept: BuiltTopic[] = [];
  for (const candidate of topics) {
    const parsed = topicSchema.safeParse(candidate);
    if (!parsed.success) continue;
    const topic = parsed.data;
    const pageStart = Math.min(Math.max(topic.pageStart, pages.min), pages.max);
    const pageEnd = Math.min(Math.max(topic.pageEnd, pageStart), pages.max);
    const seen = new Set<string>();
    const questions: BuiltQuestion[] = [];
    for (const rawQuestion of topic.questions) {
      const question = cleanQuestion(rawQuestion, pages);
      if (!question) continue;
      const key = question.prompt.toLowerCase().replace(/\s+/g, " ");
      if (seen.has(key)) continue;
      seen.add(key);
      questions.push(question);
    }
    kept.push({
      title: topic.title,
      summary: topic.summary,
      pageStart,
      pageEnd,
      terms: [...new Set(topic.terms)],
      misconceptions: [...new Set(topic.misconceptions)],
      questions,
    });
  }
  return kept;
}

/** Merge topics that continue across batches, then cap the course size. */
export function mergeTopics(batches: BuiltTopic[][]): BuiltTopic[] {
  const byTitle = new Map<string, BuiltTopic>();
  const order: string[] = [];
  for (const topic of batches.flat()) {
    const key = normaliseTitle(topic.title) || topic.title.toLowerCase();
    const existing = byTitle.get(key);
    if (!existing) {
      byTitle.set(key, { ...topic, title: topic.title.replace(/\s*\((cont(inued)?|contd\.?)\)\s*$/i, "").trim() });
      order.push(key);
      continue;
    }
    existing.pageStart = Math.min(existing.pageStart, topic.pageStart);
    existing.pageEnd = Math.max(existing.pageEnd, topic.pageEnd);
    existing.summary = existing.summary.length >= 700 ? existing.summary : `${existing.summary} ${topic.summary}`.slice(0, 900);
    existing.terms = [...new Set([...existing.terms, ...topic.terms])].slice(0, 12);
    existing.misconceptions = [...new Set([...existing.misconceptions, ...topic.misconceptions])].slice(0, 6);
    const prompts = new Set(existing.questions.map((question) => question.prompt.toLowerCase()));
    for (const question of topic.questions) if (!prompts.has(question.prompt.toLowerCase())) existing.questions.push(question);
  }
  return order
    .map((key) => byTitle.get(key)!)
    .slice(0, TOPIC_CAP)
    .map((topic) => ({ ...topic, questions: topic.questions.slice(0, QUESTIONS_PER_TOPIC) }));
}
