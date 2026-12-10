/**
 * Question writer for an uploaded PDF when no model key is set.
 *
 * Responsibility: build a small MCQ and true/false bank from the concept
 * summaries that were extracted from the file. The correct choice is a
 * sentence that actually appears in the summary. Distractors are sentences
 * from other concepts, or the same sentence with a negation, so the check
 * cannot be answered from general knowledge we invented.
 *
 * Each concept receives up to four questions. Pools are `both` so placement
 * and the warm-up can share them. The caller copies them onto the concept.
 */

export type DraftQuestion = {
  /** Index into the `concepts` array passed to `questionsFromConcepts`. */
  conceptIndex: number;
  pool: "both";
  format: "mcq" | "true_false";
  prompt: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
  sourcePage: number | null;
};

export type QuestionSource = {
  title: string;
  summary: string;
  pageStart: number | null;
};

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.?!])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 40 && sentence.length <= 220);
}

function negate(sentence: string): string {
  if (/\bnot\b/i.test(sentence)) return sentence.replace(/\bnot\b/i, "").replace(/\s+/g, " ").trim();
  return sentence.replace(/\b(is|are|happens|happen|produces|produce)\b/i, (word) => `${word} not`);
}

export function questionsFromConcepts(concepts: QuestionSource[]): DraftQuestion[] {
  const drafts: DraftQuestion[] = [];
  concepts.forEach((concept, index) => {
    const own = sentences(concept.summary);
    if (own.length === 0) return;
    const foreign = concepts
      .filter((_, other) => other !== index)
      .flatMap((other) => sentences(other.summary))
      .slice(0, 3);
    const lead = own[0];
    const distractors = [...foreign, negate(lead), `None of these describe ${concept.title}.`].slice(0, 3);
    while (distractors.length < 3) distractors.push(`This is not stated for ${concept.title}.`);

    drafts.push({
      conceptIndex: index,
      pool: "both",
      format: "mcq",
      prompt: `Which statement matches your notes on ${concept.title}?`,
      choices: [lead, distractors[0], distractors[1], distractors[2]],
      answerIndex: 0,
      explanation: lead,
      sourcePage: concept.pageStart,
    });

    drafts.push({
      conceptIndex: index,
      pool: "both",
      format: "true_false",
      prompt: lead,
      choices: ["True", "False"],
      answerIndex: 0,
      explanation: `Your notes state this directly under ${concept.title}.`,
      sourcePage: concept.pageStart,
    });

    if (own[1]) {
      drafts.push({
        conceptIndex: index,
        pool: "both",
        format: "true_false",
        prompt: negate(own[1]),
        choices: ["True", "False"],
        answerIndex: 1,
        explanation: own[1],
        sourcePage: concept.pageStart,
      });
    }
  });
  return drafts;
}
