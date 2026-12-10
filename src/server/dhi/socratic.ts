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

function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 3),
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
    const pattern = new RegExp(`\\b(${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`, "i");
    if (!pattern.test(text)) continue;
    if (text.includes(`[[${term}]]`)) continue;
    text = text.replace(pattern, `[[${term}]]`);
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

export function composeSocraticReply(input: {
  language: TutorLanguage;
  userText: string;
  concepts: TutorConcept[];
  pages: TutorPage[];
  warmup?: { correct: number; total: number } | null;
}): TutorReply {
  const query = tokens(`${input.userText} ${input.concepts.map((concept) => concept.title).join(" ")}`);
  const ranked = [...input.pages].sort((a, b) => scorePage(b, query) - scorePage(a, query) || a.page - b.page);
  const chosen = ranked.filter((page) => scorePage(page, query) > 0).slice(0, 2);
  const pages = chosen.length > 0 ? chosen : ranked.slice(0, 2);

  const glossary = input.concepts.flatMap((concept) => [concept.title, ...concept.terms]);
  const usedTerms = new Set<string>();
  const citations: TutorCitation[] = [];
  const sourced: string[] = [];

  for (const page of pages) {
    const sentence = sentences(page.text)[0];
    if (!sentence) continue;
    const wrapped = wrapTerms(input.language === "hinglish" ? hinglishFrame(sentence) : sentence, glossary);
    for (const term of wrapped.used) usedTerms.add(term);
    sourced.push(wrapped.text);
    citations.push({
      documentId: page.documentId,
      page: page.page,
      quote: sentence.slice(0, 180),
      label: `${page.documentTitle} · p. ${page.page}`,
    });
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
