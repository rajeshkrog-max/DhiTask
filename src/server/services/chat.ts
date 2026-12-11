/**
 * Dhi chat.
 *
 * Responsibility: answer one student message inside a learn session.
 * OpenRouter or OpenAI is used when a key is set. Otherwise, and if the
 * model call fails, `composeSocraticReply` writes from the extracted pages.
 *
 * Every successful tutor reply spends one Pro smart answer (free tier: 5
 * per Kolkata day). Over the cap, Dhi returns a short refusal and does not
 * mark the message as Pro. Energy is not spent — chatting is study, not a
 * generated material.
 *
 * The body may contain `[[term]]` markers. Citations are separate objects
 * the client renders as page chips.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import type { Language } from "@/db/records";
import { kolkataDayBounds } from "@/lib/dates";
import { composeSocraticReply, type TutorCitation } from "@/server/dhi/socratic";
import { PRO_ANSWER_LIMITS, quotaRemaining } from "@/server/quota/energy";
import { fail, type ServiceResult } from "@/server/http";
import { profileForPrompt } from "@/server/services/profile";

export type ChatMessageDTO = {
  id: string;
  role: "student" | "dhi";
  body: string;
  citations: TutorCitation[];
  pro: boolean;
  proAnswers: { remaining: number; limit: number };
};

export async function sendChat(input: {
  userId: string;
  sessionId: string;
  body: string;
  language?: Language;
  warmup?: { correct: number; total: number } | null;
}): Promise<ServiceResult<ChatMessageDTO>> {
  const repo = await getRepository();
  const session = await repo.getSession(input.sessionId);
  if (!session || session.userId !== input.userId) return fail("not_found", "That Dhi session was not found.", 404);
  const text = input.body.trim();
  if (text.length < 1) return fail("invalid_input", "Write a message for Dhi.", 400);
  if (input.language && input.language !== session.language) {
    await repo.updateSession(session.id, { language: input.language });
    session.language = input.language;
  }

  const user = await repo.getUser(input.userId);
  if (!user) return fail("unauthorized", "Sign in to talk to Dhi.", 401);
  const bounds = kolkataDayBounds();
  const used = await repo.countProMessages(input.userId, bounds.from, bounds.to);
  const limit = PRO_ANSWER_LIMITS[user.tier];
  const now = new Date().toISOString();

  await repo.insertMessage({
    id: randomUUID(),
    sessionId: session.id,
    role: "student",
    body: text,
    citations: [],
    pro: false,
    createdAt: now,
  });

  if (used >= limit) {
    const body =
      session.language === "hinglish"
        ? "Aaj ke 5 Pro answers khatam ho gaye. Kal midnight IST ke baad Dhi phir se detail mein padhayega. Tab tak flashcards aur apne notes ka source viewer khula hai."
        : "You've used today's Pro answers. Dhi refills at midnight IST. Until then, the flashcards and the source viewer are still open.";
    const message = await saveDhi(session.id, body, [], false);
    return { ok: true, data: { ...message, proAnswers: { remaining: 0, limit } } };
  }

  const concept = await repo.getConcept(session.conceptId);
  const concepts = concept ? await repo.listConcepts(concept.courseId) : [];
  const focus = concepts.filter((item) => item.id === session.conceptId);
  const pages: { documentId: string; documentTitle: string; page: number; text: string }[] = [];
  for (const item of concepts) {
    const document = await repo.getDocument(item.documentId);
    if (!document) continue;
    const docPages = await repo.listPages(document.id);
    for (const page of docPages) {
      if (pages.some((existing) => existing.documentId === document.id && existing.page === page.pageNumber)) continue;
      pages.push({ documentId: document.id, documentTitle: document.title, page: page.pageNumber, text: page.text });
    }
  }

  const grounded = composeSocraticReply({
    language: session.language,
    userText: text,
    concepts: (focus.length > 0 ? focus : concepts).map((item) => ({
      id: item.id,
      title: item.title,
      summary: item.summary,
      terms: item.terms,
      pageStart: item.pageStart,
    })),
    pages,
    warmup: input.warmup ?? null,
  });
  const student = profileForPrompt(await repo.getStudentProfile(input.userId));
  const modelText = await completeWithModel({
    student,
    language: session.language,
    userText: text,
    pages,
    concepts: concepts.map((item) => `${item.title}: ${item.summary}`),
    warmup: input.warmup ?? null,
    fallbackTerms: grounded.terms,
  });
  const body = modelText ? wrapKnownTerms(modelText, grounded.terms) : grounded.body;
  const citations = modelText ? citationsFromReply(body, pages) : grounded.citations;
  const message = await saveDhi(session.id, body, citations.length > 0 ? citations : grounded.citations, true);
  return { ok: true, data: { ...message, proAnswers: { remaining: quotaRemaining(limit, used + 1), limit } } };
}

async function saveDhi(sessionId: string, body: string, citations: TutorCitation[], pro: boolean) {
  const repo = await getRepository();
  const message = {
    id: randomUUID(),
    sessionId,
    role: "dhi" as const,
    body,
    citations,
    pro,
    createdAt: new Date().toISOString(),
  };
  await repo.insertMessage(message);
  return { id: message.id, role: message.role, body: message.body, citations, pro };
}

function wrapKnownTerms(text: string, terms: string[]): string {
  let body = text;
  const ordered = [...terms].sort((a, b) => b.length - a.length);
  for (const term of ordered) {
    if (term.length < 4 || body.includes(`[[${term}]]`)) continue;
    const pattern = new RegExp(`\\b(${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`, "i");
    body = body.replace(pattern, `[[${term}]]`);
  }
  return body;
}

function citationsFromReply(
  body: string,
  pages: { documentId: string; documentTitle: string; page: number; text: string }[],
): TutorCitation[] {
  const citations: TutorCitation[] = [];
  for (const page of pages) {
    const snippet = page.text.replace(/\s+/g, " ").slice(0, 80);
    if (snippet.length < 24) continue;
    if (body.toLowerCase().includes(snippet.slice(0, 24).toLowerCase())) {
      citations.push({
        documentId: page.documentId,
        page: page.page,
        quote: snippet,
        label: `${page.documentTitle} · p. ${page.page}`,
      });
    }
  }
  if (citations.length > 0) return citations.slice(0, 3);
  return pages.slice(0, 2).map((page) => ({
    documentId: page.documentId,
    page: page.page,
    label: `${page.documentTitle} · p. ${page.page}`,
  }));
}

async function completeWithModel(input: {
  /** From the welcome chat: name, level, what is hard. Null before it. */
  student: string | null;
  language: Language;
  userText: string;
  pages: { documentTitle: string; page: number; text: string }[];
  concepts: string[];
  warmup: { correct: number; total: number } | null;
  fallbackTerms: string[];
}): Promise<string | null> {
  const key = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
  if (!key) return null;
  const openrouter = Boolean(process.env.OPENROUTER_API_KEY);
  const source = input.pages
    .slice(0, 6)
    .map((page) => `[${page.documentTitle} p.${page.page}]\n${page.text.slice(0, 1200)}`)
    .join("\n\n");
  try {
    const response = await fetch(openrouter ? "https://openrouter.ai/api/v1/chat/completions" : "https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || process.env.OPENAI_MODEL || (openrouter ? "openai/gpt-4o-mini" : "gpt-4o-mini"),
        temperature: 0.4,
        messages: [
          {
            role: "system",
            content: [
              "You are Dhi, a warm, sharp Socratic tutor for an Indian school or college student preparing for an exam.",
              "Teach only from the source pages below. If the answer is not in them, say so in one line and steer back to the topic. Never invent facts or page numbers.",
              "Keep replies short: 2-4 short paragraphs, under 150 words. Simple words first, then the exact exam term.",
              "When it helps, use one everyday Indian example or comparison (a dam, a kitchen, a cricket match) to make the idea click.",
              "If the student's answer is wrong, say what is right first, gently, then fix the exact misunderstanding. If it is right, confirm briefly and go one step deeper.",
              "Write chemical formulas with subscripts (CO₂, H₂O, C₆H₁₂O₆) and use → for reactions.",
              "Wrap the important concept terms in [[double brackets]].",
              "End with exactly one short check question that makes the student think, not recall a word.",
              input.language === "hinglish"
                ? "Reply in Hinglish: Hindi sentence glue, English science terms."
                : "Reply in clear English.",
              input.student ? `About this student: ${input.student}` : "",
              `Known terms: ${input.fallbackTerms.join(", ")}`,
              input.warmup ? `Warm-up score: ${input.warmup.correct} of ${input.warmup.total}.` : "",
              source,
            ].join("\n"),
          },
          ...input.concepts.slice(0, 4).map((concept) => ({ role: "system", content: concept })),
          { role: "user", content: input.userText },
        ],
      }),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = payload.choices?.[0]?.message?.content?.trim();
    return content || null;
  } catch {
    return null;
  }
}
