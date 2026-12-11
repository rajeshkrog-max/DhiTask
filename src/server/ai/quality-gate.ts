/**
 * Quality gate: every AI-built question is checked before a student sees it.
 *
 * Responsibility (docs/QUALITY.md):
 * 1. Rule checks (quality-rules.ts) on every question: duplicates, meta
 *    prompts, explanation names the answer, formula formatting.
 * 2. AI review: a second model call acts as a strict examiner. It sees each
 *    question with the page it cites and returns keep / fix / drop plus issue
 *    codes. A "fix" must pass the same validation as a new question
 *    (course-schema.ts cleanQuestion) and the rule checks again, or the
 *    question is dropped.
 * 3. A report (counts per verdict and issue) is returned for the quality
 *    numbers stored on the document (documents.build_report).
 *
 * Failure policy: if a review call fails, the questions it covered are kept
 * after the rule checks only (counted as `unreviewed`). The gate never
 * blocks an upload.
 */
import "server-only";

import { aiConfigured, callJson, mapLimit } from "@/server/ai/client";
import { cleanQuestion, type BuiltQuestion, type BuiltTopic } from "@/server/ai/course-schema";
import { ISSUE_CODES, applyRules, type IssueCode } from "@/server/ai/quality-rules";

const REVIEW_BATCH = 12;

export type GateReport = {
  questionsIn: number;
  kept: number;
  fixed: number;
  dropped: number;
  unreviewed: number;
  issues: Partial<Record<IssueCode, number>>;
};

function emptyReport(): GateReport {
  return { questionsIn: 0, kept: 0, fixed: 0, dropped: 0, unreviewed: 0, issues: {} };
}

function count(report: GateReport, issues: readonly string[]) {
  for (const issue of issues) {
    if ((ISSUE_CODES as readonly string[]).includes(issue)) {
      report.issues[issue as IssueCode] = (report.issues[issue as IssueCode] ?? 0) + 1;
    }
  }
}

function systemPrompt(examTrack: string): string {
  return `You are a strict senior examiner reviewing practice questions for Indian students (exam: ${examTrack.toUpperCase()}).
Each question comes with the source page text it must be based on.
For every question decide:
- "keep": correct, exactly one right answer, all choices different in meaning, clear, fair for the exam, explanation names the right answer.
- "fix": the idea is good but something is wrong; return the corrected full question.
- "drop": not supported by the source, ambiguous beyond repair, trivial, or off-topic.
Issue codes (use any that apply): wrong_answer, multiple_correct, duplicate_choices, not_supported, unclear, too_easy, off_level, explanation_missing_answer, length_giveaway, bad_mixup_notes.
Return JSON: {"reviews":[{"id":"...","verdict":"keep|fix|drop","issues":["..."],"fixed":{"format":"mcq","prompt":"...","choices":["...","...","...","..."],"answerIndex":0,"explanation":"Correct: ... because ...","sourcePage":1,"choiceNotes":[null,"...","...","..."]}}]}
Only include "fixed" when verdict is "fix". Keep the language of the original. Use only facts from the source page.`;
}

type Item = { id: string; topic: number; index: number; question: BuiltQuestion };

/** Run rule checks, then AI review. Returns topics with the surviving questions and a report. */
export async function runQualityGate(
  topics: BuiltTopic[],
  pages: Map<number, string>,
  examTrack: string,
): Promise<{ topics: BuiltTopic[]; report: GateReport }> {
  const report = emptyReport();
  const pageRange = { min: Math.min(...pages.keys()), max: Math.max(...pages.keys()) };

  // 1. Rules.
  const items: Item[] = [];
  topics.forEach((topic, topicIndex) =>
    topic.questions.forEach((question, index) => {
      report.questionsIn += 1;
      const result = applyRules(question);
      count(report, result.issues);
      if (!result.question) {
        report.dropped += 1;
        return;
      }
      items.push({ id: `t${topicIndex}q${index}`, topic: topicIndex, index, question: result.question });
    }),
  );

  const survivors = new Map<string, BuiltQuestion>(items.map((item) => [item.id, item.question]));

  // 2. AI review.
  if (aiConfigured() && items.length > 0) {
    const batches: Item[][] = [];
    for (let index = 0; index < items.length; index += REVIEW_BATCH) batches.push(items.slice(index, index + REVIEW_BATCH));
    await mapLimit(batches, 3, async (batch) => {
      const payload = batch.map((item) => ({
        id: item.id,
        topic: topics[item.topic]?.title,
        question: item.question,
        sourcePageText: (pages.get(item.question.sourcePage) ?? "").slice(0, 1800),
      }));
      let reviews: { id?: unknown; verdict?: unknown; issues?: unknown; fixed?: unknown }[] = [];
      try {
        const reply = (await callJson({
          system: systemPrompt(examTrack),
          parts: [{ type: "text", text: JSON.stringify(payload) }],
          maxTokens: 7000,
        })) as { reviews?: typeof reviews };
        reviews = Array.isArray(reply.reviews) ? reply.reviews : [];
      } catch {
        reviews = [];
      }
      const byId = new Map(reviews.filter((review) => typeof review.id === "string").map((review) => [review.id as string, review]));
      for (const item of batch) {
        const review = byId.get(item.id);
        if (!review) {
          report.unreviewed += 1;
          continue;
        }
        const issues = Array.isArray(review.issues) ? review.issues.filter((issue): issue is string => typeof issue === "string") : [];
        count(report, issues);
        if (review.verdict === "drop") {
          survivors.delete(item.id);
          report.dropped += 1;
        } else if (review.verdict === "fix") {
          const cleaned = cleanQuestion(review.fixed, pageRange);
          const ruled = cleaned ? applyRules(cleaned).question : null;
          if (ruled) {
            survivors.set(item.id, ruled);
            report.fixed += 1;
          } else {
            survivors.delete(item.id);
            report.dropped += 1;
          }
        }
      }
    });
  } else {
    report.unreviewed += items.length;
  }

  report.kept = survivors.size - report.fixed;
  const next = topics.map((topic, topicIndex) => ({
    ...topic,
    questions: topic.questions
      .map((_, index) => survivors.get(`t${topicIndex}q${index}`))
      .filter((question): question is BuiltQuestion => Boolean(question)),
  }));
  return { topics: next, report };
}
