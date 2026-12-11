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

const AUXILIARIES: Record<string, string> = {
  is: "is not",
  are: "are not",
  was: "was not",
  were: "were not",
  can: "cannot",
  will: "will not",
  has: "does not have",
  have: "do not have",
};

const THIRD_PERSON_VERBS = [
  "occur", "bind", "produce", "release", "take", "reduce", "convert", "split", "form", "contain",
  "happen", "use", "need", "require", "absorb", "transport", "carry", "make", "give", "fix",
  "break", "store", "help", "control", "increase", "decrease", "cause", "lead", "act", "move",
  "depend", "consist", "generate", "catalyse", "catalyze", "provide", "remove", "allow", "prevent",
];

/**
 * Turn a true sentence into a false one, or return null when that cannot be
 * done safely. Callers must skip the question on null: a true sentence that
 * comes back unchanged would be graded as "False" and punish a right answer.
 */
export function negate(sentence: string): string | null {
  if (/\b(not|cannot|never)\b/i.test(sentence)) {
    const flipped = sentence.replace(/\s*\b(not|never)\b/i, "").replace(/\bcannot\b/i, "can").replace(/\s+/g, " ").trim();
    return flipped !== sentence ? flipped : null;
  }
  const aux = sentence.match(/\b(is|are|was|were|can|will|has|have)\b/i);
  if (aux && aux.index !== undefined) {
    const word = aux[0];
    const replacement = AUXILIARIES[word.toLowerCase()];
    const cased = word[0] === word[0].toUpperCase() ? replacement[0].toUpperCase() + replacement.slice(1) : replacement;
    return sentence.slice(0, aux.index) + cased + sentence.slice(aux.index + word.length);
  }
  // Third-person verbs such as "occurs", "binds", "produces" → "does not occur".
  for (const base of THIRD_PERSON_VERBS) {
    const pattern = new RegExp(`\\b${base}(?:s|es)\\b`, "i");
    const found = sentence.match(pattern);
    if (found && found.index !== undefined && found.index > 0) {
      return sentence.slice(0, found.index) + `does not ${base}` + sentence.slice(found.index + found[0].length);
    }
  }
  return null;
}

/** Small deterministic hash so the same upload always gets the same answer order. */
function seed(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Put the correct answer at a position chosen from the prompt, not always first. */
export function placeAnswer(answer: string, distractors: string[], key: string): { choices: string[]; answerIndex: number } {
  const choices = [...distractors];
  const answerIndex = seed(key) % (choices.length + 1);
  choices.splice(answerIndex, 0, answer);
  return { choices, answerIndex };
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
    const negatedLead = negate(lead);
    const distractors = [...foreign, ...(negatedLead ? [negatedLead] : []), `None of these describe ${concept.title}.`].slice(0, 3);
    while (distractors.length < 3) distractors.push(`This is not stated for ${concept.title}.`);

    const prompt = `Which statement matches your notes on ${concept.title}?`;
    const placed = placeAnswer(lead, distractors.slice(0, 3), `${prompt}|${lead}`);
    drafts.push({
      conceptIndex: index,
      pool: "both",
      format: "mcq",
      prompt,
      choices: placed.choices,
      answerIndex: placed.answerIndex,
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

    const negatedSecond = own[1] ? negate(own[1]) : null;
    if (own[1] && negatedSecond) {
      drafts.push({
        conceptIndex: index,
        pool: "both",
        format: "true_false",
        prompt: negatedSecond,
        choices: ["True", "False"],
        answerIndex: 1,
        explanation: own[1],
        sourcePage: concept.pageStart,
      });
    }
  });
  return drafts;
}
