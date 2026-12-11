/**
 * Rule checks every question passes before a student sees it. Pure, no AI.
 *
 * These are the first half of the quality gate (docs/QUALITY.md). They catch
 * problems that can be detected without understanding the subject:
 *
 * - duplicate_choices: two options say the same thing (same words in a
 *   different order; for equations, the same terms on each side).
 * - meta_prompt: the question is about "your notes" instead of the subject.
 * - explanation_missing_answer: the explanation never names the right
 *   answer. Fixed here by prefixing "Correct answer: …".
 * - length_giveaway: the right option is much longer than the others
 *   (a test-taking giveaway). Flagged for the AI reviewer, not dropped.
 * Formulas are formatted with subscripts (src/lib/chem.ts).
 *
 * Issue codes are shared with the AI reviewer and the quality numbers.
 */
import { formatChem } from "@/lib/chem";

import type { BuiltQuestion } from "@/server/ai/course-schema";

export const ISSUE_CODES = [
  "duplicate_choices",
  "meta_prompt",
  "explanation_missing_answer",
  "length_giveaway",
  "wrong_answer",
  "multiple_correct",
  "not_supported",
  "unclear",
  "too_easy",
  "off_level",
  "bad_mixup_notes",
] as const;

export type IssueCode = (typeof ISSUE_CODES)[number];

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[₀-₉]/g, (digit) => String("₀₁₂₃₄₅₆₇₈₉".indexOf(digit)))
    .replace(/[^a-z0-9ऀ-ॿ+→]+/g, " ")
    .split(/\s+/)
    .filter((word) => word && word !== "+" && !["the", "a", "an", "of", "and", "is", "are", "in"].includes(word));
}

/** A canonical form: equations keep their direction, other text is order-free. */
function canonical(choice: string): string {
  const unified = choice.replace(/->|⟶|=>/g, "→");
  const sides = unified.split("→");
  if (sides.length === 2) return sides.map((side) => words(side).sort().join(" ")).join(" → ");
  return words(unified).sort().join(" ");
}

export function hasDuplicateChoices(choices: string[]): boolean {
  const seen = new Set<string>();
  for (const choice of choices) {
    const key = canonical(choice);
    if (!key) continue;
    if (seen.has(key)) return true;
    seen.add(key);
  }
  return false;
}

const META = /\b(your|my|these|the given) notes\b|which statement matches|according to the (notes|pdf|document|material)|in the (pdf|document) above/i;

function contains(haystack: string, needle: string): boolean {
  const clean = (text: string) => words(text).join(" ");
  const answer = clean(needle);
  return answer.length > 0 && clean(haystack).includes(answer);
}

export type RuleResult = { question: BuiltQuestion | null; issues: IssueCode[] };

export function applyRules(input: BuiltQuestion): RuleResult {
  const issues: IssueCode[] = [];
  const question: BuiltQuestion = {
    ...input,
    prompt: formatChem(input.prompt),
    choices: input.format === "mcq" ? input.choices.map(formatChem) : input.choices,
    explanation: formatChem(input.explanation),
  };

  if (META.test(question.prompt)) return { question: null, issues: ["meta_prompt"] };
  if (question.format === "mcq" && hasDuplicateChoices(question.choices)) return { question: null, issues: ["duplicate_choices"] };

  const answer = question.choices[question.answerIndex] ?? "";
  if (question.format === "mcq" && !/^correct\b/i.test(question.explanation) && !contains(question.explanation, answer)) {
    issues.push("explanation_missing_answer");
    question.explanation = `Correct answer: ${answer}. ${question.explanation}`;
  }
  if (question.format === "true_false" && !/\b(true|false|correct|incorrect)\b/i.test(question.explanation)) {
    issues.push("explanation_missing_answer");
    question.explanation = `${answer}. ${question.explanation}`;
  }

  if (question.format === "mcq") {
    const others = question.choices.filter((_, index) => index !== question.answerIndex);
    const mean = others.reduce((sum, choice) => sum + choice.length, 0) / Math.max(1, others.length);
    if (answer.length > 40 && answer.length > mean * 2) issues.push("length_giveaway");
  }
  return { question, issues };
}
