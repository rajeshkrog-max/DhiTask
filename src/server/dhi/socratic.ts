/**
 * On-device Socratic tutor.
 *
 * Responsibility: write Dhi's reply from the student's message and the
 * pages that were extracted from their PDF. Used whenever OpenRouter /
 * OpenAI is not configured, and as the fallback if a model call fails.
 *
 * The reply is grounded: every factual sentence is copied from a source
 * page (trimmed), never paraphrased from model memory. Concept terms the
 * course already knows are wrapped in `[[term]]` so the client can render
 * the orange underlined chips. Citations point at the pages those
 * sentences came from.
 *
 * Shape of a reply:
 *   1. One connecting sentence, in English or Hinglish.
 *   2. Up to three sourced sentences.
 *   3. The warm-up score, when the learn loop just finished one.
 *   4. A single check question — Dhi does not close the loop for the student.
 *
 * Inputs: message, language, concepts, pages, optional warm-up tally.
 * Output: body with markers, citations, and the terms that were wrapped.
 */

export type TutorLanguage = "english" | "hinglish";

export type TutorConcept = {
  id: string;
  title: string;
  summary: string;
  terms: string[];
  pageStart: number | null;
};

export type TutorPage = {
  documentId: string;
  documentTitle: string;
  page: number;
  text: string;
};

export type TutorCitation = {
  documentId: string;
  page: number;
  quote?: string;
  label: string;
};

export type TutorReply = {
  body: string;
  citations: TutorCitation[];
  terms: string[];
};

/** Short words that carry no topic. Three-letter science terms (ATP, DNA, ETS) still count. */
const FILLER = new Set(["the", "and", "for", "are", "was", "how", "why", "who", "its", "his", "her", "you", "can", "not", "but", "has", "had", "all", "one", "two", "get", "got", "use", "out", "our", "any", "hai", "kya", "aur", "toh", "mein", "made", "make"]);

function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 2 && !FILLER.has(token)),
  );
}

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.?!])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 30);
}

function scorePage(page: TutorPage, query: Set<string>): number {
  const words = tokens(page.text);
  let score = 0;
  for (const token of query) if (words.has(token)) score += 1;
  return score;
}

function wrapTerms(sentence: string, terms: string[]): { text: string; used: string[] } {
  const used: string[] = [];
  let text = sentence;
  const ordered = [...terms].sort((a, b) => b.length - a.length);
  for (const term of ordered) {
    if (term.length < 4) continue;
    if (text.includes(`[[${term}]]`)) continue;
    const pattern = new RegExp(`\\b(${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`, "i");
    // Only look outside existing [[...]] markers, so a shorter term never
    // lands inside a longer one that was already wrapped ([[[[a]] b]]).
    const parts = text.split(/(\[\[[^\]]*\]\])/);
    const target = parts.findIndex((part) => !part.startsWith("[[") && pattern.test(part));
    if (target === -1) continue;
    parts[target] = parts[target].replace(pattern, `[[${term}]]`);
    text = parts.join("");
    used.push(term);
  }
  return { text, used };
}

function hinglishFrame(english: string): string {
  return english
    .replace(/\bhappens in the\b/gi, "hota hai — location:")
    .replace(/\bis the first step of\b/gi, "cellular respiration ka pehla step hai:")
    .replace(/\bsplits\b/gi, "todta hai")
    .replace(/\bwith a net gain of\b/gi, "net gain hota hai")
    .replace(/\bconverts\b/gi, "badalta hai")
    .replace(/\breleases\b/gi, "release karta hai")
    .replace(/\bproduces\b/gi, "banata hai");
}

/** Words that say how to ask, not what to ask about. English and common Hinglish. */
const QUESTION_WORDS = new Set([
  "what", "when", "where", "which", "whose", "does", "explain", "tell", "about", "please", "simply", "simple",
  "again", "more", "this", "that", "these", "those", "topic", "help", "understand", "detail", "details",
  "with", "from", "have", "there", "their", "they", "your", "page", "kahan", "kaise", "kyun", "kyon", "samjhao",
  "samjha", "batao", "bata", "hota", "hoti", "hote", "kaun", "kitna", "kitne", "matlab", "mujhe", "kuch",
]);

function overlap(sentence: string, asked: string[]): number {
  const words = tokens(sentence);
  return asked.reduce((sum, token) => sum + (words.has(token) ? 1 : 0), 0);
}

export function composeSocraticReply(input: {
  language: TutorLanguage;
  userText: string;
  concepts: TutorConcept[];
  pages: TutorPage[];
  warmup?: { correct: number; total: number } | null;
}): TutorReply {
  const glossary = input.concepts.flatMap((concept) => [concept.title, ...concept.terms]);
  const usedTerms = new Set<string>();
  const citations: TutorCitation[] = [];
  const sourced: string[] = [];

  // Rank individual sentences by how many of the student's own words they share,
  // so the reply answers what was asked instead of always reading page one.
  const asked = [...tokens(input.userText)].filter((token) => !QUESTION_WORDS.has(token));
  const candidates = input.pages.flatMap((page) =>
    sentences(page.text).map((sentence, position) => ({ page, sentence, position, score: overlap(sentence, asked) })),
  );
  const best = Math.max(0, ...candidates.map((candidate) => candidate.score));
  const offTopic = asked.length > 0 && best === 0;

  let picked: typeof candidates = [];
  if (best > 0) {
    picked = [...candidates]
      .filter((candidate) => candidate.score > 0)
      .sort((a, b) => b.score - a.score || a.page.page - b.page.page || a.position - b.position)
      .slice(0, 3);
  } else if (!offTopic) {
    // A generic ask ("explain this") — open with the topic's first sourced lines.
    const query = tokens(input.concepts.map((concept) => concept.title).join(" "));
    const ranked = [...input.pages].sort((a, b) => scorePage(b, query) - scorePage(a, query) || a.page - b.page);
    picked = ranked
      .slice(0, 2)
      .map((page) => ({ page, sentence: sentences(page.text)[0], position: 0, score: 0 }))
      .filter((candidate) => Boolean(candidate.sentence));
  }

  for (const { page, sentence } of picked) {
    const wrapped = wrapTerms(input.language === "hinglish" ? hinglishFrame(sentence) : sentence, glossary);
    for (const term of wrapped.used) usedTerms.add(term);
    sourced.push(wrapped.text);
    if (!citations.some((citation) => citation.documentId === page.documentId && citation.page === page.page)) {
      citations.push({
        documentId: page.documentId,
        page: page.page,
        quote: sentence.slice(0, 180),
        label: `${page.documentTitle} · p. ${page.page}`,
      });
    }
  }

  if (offTopic) {
    const topic = input.concepts[0]?.title;
    sourced.push(
      input.language === "hinglish"
        ? `Yeh mujhe tumhare notes mein nahi mila${topic ? `, jo [[${topic}]] ke baare mein hain` : ""}. Main sirf tumhare PDF se padhata hoon, toh is topic se related kuch poocho.`
        : `I could not find that in your notes${topic ? ` for [[${topic}]]` : ""}. I only teach from your PDF, so ask me something about this topic.`,
    );
    if (topic) usedTerms.add(topic);
  }

  const titles = input.concepts.map((concept) => concept.title).filter(Boolean);
  const pathway = titles.length > 1 ? titles.join(" → ") : (titles[0] ?? "this topic");
  const opener =
    input.language === "hinglish"
      ? `Chalo, isko source se connect karte hain: [[${pathway}]].`
      : `A good way to connect this is: [[${pathway}]].`;
  if (titles.length > 0) usedTerms.add(pathway);

  const warmupLine = input.warmup
    ? input.language === "hinglish"
      ? `Warm-up mein ${input.warmup.correct} of ${input.warmup.total} sahi the, toh base solid hai.`
      : `You got ${input.warmup.correct} of ${input.warmup.total} right in the warm-up, so you already have a starting point.`
    : null;

  const checkConcept = input.concepts[0];
  const check =
    input.language === "hinglish"
      ? `Pehla check: ${checkConcept ? `[[${checkConcept.title}]]` : "yeh idea"} ke baad next step kya hota hai, aur uska main output kya hai?`
      : `First check: what happens in the next step after ${checkConcept ? `[[${checkConcept.title}]]` : "this idea"}, and what is its main output?`;
  if (checkConcept) usedTerms.add(checkConcept.title);

  const body = [opener, ...sourced, warmupLine, check].filter(Boolean).join("\n\n");
  return { body, citations, terms: [...usedTerms] };
}
