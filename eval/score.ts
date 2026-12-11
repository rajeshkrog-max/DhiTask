/**
 * Scoring for the ingestion test set. Pure functions: given what the
 * pipeline produced for one sample and that sample's expectations, return a
 * score out of 100 and the reasons points were lost.
 *
 * Weights (see docs/QUALITY.md):
 *   15  topic count inside the expected range
 *   25  coverage: required topics present
 *   10  nothing forbidden (ads, index pages) became a topic
 *   10  OCR used when the sample needs it (scans, garbled Hindi)
 *   10  enough questions (≥ 3 per topic on average)
 *   15  quality-gate pass rate (kept + fixed) / questions in
 *   10  final checks: no duplicate options, answer named in explanation,
 *       right answers spread over letters (no letter > 50 %)
 *    5  mix-up coverage: wrong MCQ options that explain the misunderstanding
 */
import type { BuildReport } from "@/server/ai/ingest";
import type { BuiltTopic } from "@/server/ai/course-schema";
import { hasDuplicateChoices } from "@/server/ai/quality-rules";

export type Expectation = {
  kind: string;
  examTrack: string;
  minTopics: number;
  maxTopics: number;
  mustCover: string[][];
  mustNotCover: string[];
  expectOcr: boolean;
};

export type SampleScore = {
  name: string;
  score: number;
  lost: string[];
  topics: string[];
  questions: number;
  gatePassRate: number | null;
  ocrPages: number;
  durationMs: number;
};

const lower = (text: string) => text.toLowerCase();

export function scoreSample(name: string, expect: Expectation, topics: BuiltTopic[] | null, report: BuildReport | null): SampleScore {
  const lost: string[] = [];
  if (!topics || !report || report.builtWith !== "ai") {
    return { name, score: 0, lost: ["course was not built by the AI (fallback to rules or failure)"], topics: [], questions: 0, gatePassRate: null, ocrPages: report?.ocrPages ?? 0, durationMs: report?.durationMs ?? 0 };
  }
  let score = 0;

  // Topic count.
  if (topics.length >= expect.minTopics && topics.length <= expect.maxTopics) score += 15;
  else lost.push(`topic count ${topics.length} outside ${expect.minTopics}-${expect.maxTopics}`);

  // Coverage.
  const haystacks = topics.map((topic) => lower(`${topic.title} ${topic.summary}`));
  const missing = expect.mustCover.filter((options) => !options.some((option) => haystacks.some((text) => text.includes(lower(option)))));
  score += 25 * (1 - missing.length / Math.max(1, expect.mustCover.length));
  for (const options of missing) lost.push(`missing topic: ${options[0]}`);

  // Forbidden topics.
  const bad = expect.mustNotCover.filter((word) => topics.some((topic) => lower(topic.title).includes(lower(word))));
  if (bad.length === 0) score += 10;
  else lost.push(`unwanted topic: ${bad.join(", ")}`);

  // OCR.
  if (!expect.expectOcr || report.ocrPages > 0) score += 10;
  else lost.push("expected OCR but no page was read as an image");

  // Question volume.
  const questions = topics.flatMap((topic) => topic.questions);
  const perTopic = questions.length / Math.max(1, topics.length);
  score += 10 * Math.min(1, perTopic / 3);
  if (perTopic < 3) lost.push(`only ${perTopic.toFixed(1)} questions per topic`);

  // Gate pass rate.
  const gate = report.gate;
  const passRate = gate && gate.questionsIn > 0 ? (gate.kept + gate.fixed) / gate.questionsIn : null;
  score += 15 * (passRate ?? 0);
  if (passRate !== null && passRate < 0.8) lost.push(`quality gate passed only ${(passRate * 100).toFixed(0)}%`);

  // Final checks.
  const mcqs = questions.filter((question) => question.format === "mcq");
  const dupes = mcqs.filter((question) => hasDuplicateChoices(question.choices)).length;
  const unnamed = mcqs.filter((question) => !/^correct/i.test(question.explanation) && !lower(question.explanation).includes(lower(question.choices[question.answerIndex] ?? "").slice(0, 12))).length;
  const letters = [0, 0, 0, 0];
  for (const question of mcqs) letters[question.answerIndex] = (letters[question.answerIndex] ?? 0) + 1;
  const topShare = mcqs.length ? Math.max(...letters) / mcqs.length : 0;
  let finals = 10;
  if (dupes > 0) {
    finals -= 4;
    lost.push(`${dupes} question(s) with duplicate options`);
  }
  if (unnamed > 0) {
    finals -= 3;
    lost.push(`${unnamed} explanation(s) do not name the answer`);
  }
  if (mcqs.length >= 6 && topShare > 0.5) {
    finals -= 3;
    lost.push(`answers bunched on one letter (${(topShare * 100).toFixed(0)}%)`);
  }
  score += finals;

  // Mix-up coverage.
  const wrong = mcqs.flatMap((question) => question.choiceNotes.filter((_, index) => index !== question.answerIndex));
  const noted = wrong.filter((note) => typeof note === "string" && note.length > 0).length;
  const coverage = wrong.length ? noted / wrong.length : 0;
  score += 5 * coverage;
  if (coverage < 0.7) lost.push(`mix-up notes on only ${(coverage * 100).toFixed(0)}% of wrong options`);

  return {
    name,
    score: Math.round(score),
    lost,
    topics: topics.map((topic) => topic.title),
    questions: questions.length,
    gatePassRate: passRate,
    ocrPages: report.ocrPages,
    durationMs: report.durationMs,
  };
}
