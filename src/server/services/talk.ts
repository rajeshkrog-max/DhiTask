/**
 * "Talk to Dhi": a free conversation, not a quiz (docs/PRODUCT_FLOW.md).
 *
 * Dhi knows the student (welcome-chat profile), their subjects and chapters
 * with progress and weak topics, today's sessions and the trial status, and
 * gets the most relevant pages from the student's own notes for the question.
 * It can explain a topic, calm exam nerves, help plan, or point to the next
 * step. Replies are JSON { reply, suggestions } so the app can show tap-to-send
 * follow-ups.
 *
 * The browser keeps the conversation and sends the last 12 messages; nothing
 * is stored. Without an AI key a short rule-based reply points to the next step.
 * Cost: one small-model call per message, at most 500 output tokens.
 */
import "server-only";

import { z } from "zod";

import { getRepository } from "@/db";
import { kolkataDate } from "@/lib/dates";
import { canonicalSubject } from "@/lib/subjects";
import { aiConfigured, callJson } from "@/server/ai/client";
import { fail, type ServiceResult } from "@/server/http";
import { chapterProgress } from "@/server/services/chapters";
import { profileForPrompt } from "@/server/services/profile";

export const talkInputSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["student", "dhi"]), body: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(24),
});

const replySchema = z.object({
  reply: z.string().min(1).max(2400),
  suggestions: z.array(z.string().min(2).max(60)).max(3).default([]),
});

export type TalkReply = { reply: string; suggestions: string[]; builtWith: "ai" | "rules" };

const STRESS = /\b(scared|fear|stress|stressed|anxious|nervous|panic|tension|darr?|dar lag|cry|can'?t focus|cannot focus|overwhelm)/i;
const PLAN = /\b(plan|schedule|timetable|time table|routine|calendar|kaise padh|how (do|should) i study)/i;

export async function talkToDhi(userId: string, input: unknown): Promise<ServiceResult<TalkReply>> {
  const parsed = talkInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", "Write a message for Dhi.", 400);
  const messages = parsed.data.messages.slice(-12);
  const last = messages[messages.length - 1]!;
  if (last.role !== "student") return fail("invalid_input", "The last message should be yours.", 400);

  const repo = await getRepository();
  const user = await repo.getUser(userId);
  const profile = await repo.getStudentProfile(userId);
  const courses = await repo.listCourses(userId);
  const today = kolkataDate();

  const chapters: string[] = [];
  const pages: { label: string; text: string; score: number }[] = [];
  const words = new Set(last.body.toLowerCase().split(/[^a-z0-9ऀ-ॿ]+/).filter((word) => word.length > 3));
  for (const course of courses) {
    const progress = await chapterProgress(userId, course);
    const weak = progress.topics.filter((topic) => topic.state === "weak").map((topic) => topic.title);
    chapters.push(
      `${canonicalSubject(course.subject)} › ${course.title}: ${course.status ?? "active"}, ${progress.percent}% done${weak.length ? `, weak: ${weak.join(", ")}` : ""}${progress.topics.length ? `; topics: ${progress.topics.map((topic) => topic.title).join(", ")}` : ""}`,
    );
    for (const document of await repo.listDocuments(course.id)) {
      for (const page of await repo.listPages(document.id)) {
        const lower = page.text.toLowerCase();
        const score = [...words].reduce((sum, word) => sum + (lower.includes(word) ? 1 : 0), 0);
        if (score > 0) pages.push({ label: `${course.title} p.${page.pageNumber}`, text: page.text.slice(0, 1600), score });
      }
    }
  }
  const relevant = pages.sort((a, b) => b.score - a.score).slice(0, 3);

  const todayItems: string[] = [];
  for (const plan of (await repo.listPlans(userId)).filter((item) => item.status === "active")) {
    for (const task of await repo.listTasks(plan.id)) {
      if (task.scheduledOn === today) todayItems.push(`${task.title} (${task.status})`);
    }
  }

  if (!aiConfigured()) return { ok: true, data: ruleReply(last.body, profile?.callName ?? user?.name ?? "", courses.length, todayItems.length) };

  const system = [
    "You are Dhi, a calm, warm and clever study partner for an Indian school student. Talk like a kind elder sibling, not a robot.",
    "Keep replies short: 2-5 short sentences or a tiny list. One idea at a time. Never lecture.",
    "If they ask about a topic, explain simply with one everyday Indian example, using their notes below when relevant, then ask one small check question.",
    "If they sound stressed or scared, first acknowledge the feeling in one line, then give one small, doable next step. Suggest talking to a parent or teacher if it sounds heavy. Never diagnose.",
    "If they ask about planning, use their chapters and today's sessions; suggest small sessions and breaks; never shame missed days.",
    "Never invent facts that are not in their notes or basic school knowledge. If unsure, say so.",
    "Write chemical formulas with subscripts (CO₂). Match their language: Hinglish if they write Hinglish.",
    'Reply with JSON: { "reply": string, "suggestions": up to 3 short follow-ups the student might tap (in their voice) }.',
    profileForPrompt(profile) ? `About the student: ${profileForPrompt(profile)}` : "",
    `Today is ${today}.`,
    chapters.length ? `Their chapters:\n${chapters.join("\n")}` : "They have not added any chapters yet. Gently suggest starting the 7-day plan with one subject, or trying a ready chapter.",
    todayItems.length ? `Today's sessions: ${todayItems.join("; ")}` : "No sessions planned today.",
    relevant.length ? `From their notes:\n${relevant.map((page) => `[${page.label}]\n${page.text}`).join("\n\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  try {
    const transcript = messages.map((message) => `${message.role === "student" ? "Student" : "Dhi"}: ${message.body}`).join("\n");
    const raw = await callJson({ system, parts: [{ type: "text", text: transcript }], maxTokens: 500, timeoutMs: 30_000 });
    const reply = replySchema.safeParse(raw);
    if (!reply.success) return { ok: true, data: ruleReply(last.body, profile?.callName ?? "", courses.length, todayItems.length) };
    return { ok: true, data: { ...reply.data, builtWith: "ai" } };
  } catch {
    return { ok: true, data: ruleReply(last.body, profile?.callName ?? "", courses.length, todayItems.length) };
  }
}

function ruleReply(text: string, name: string, chapters: number, todayCount: number): TalkReply {
  const hi = name ? `${name}, ` : "";
  if (STRESS.test(text)) {
    return {
      builtWith: "rules",
      reply: `${hi}that feeling is real, and lots of students have it. Let's not look at the whole mountain. Pick one small topic, 15 minutes, then a break. If it feels heavy, talk to someone at home or a teacher too.`,
      suggestions: ["Give me one small thing to do", "Plan my week", "I want a break first"],
    };
  }
  if (PLAN.test(text)) {
    return {
      builtWith: "rules",
      reply: chapters === 0 ? `${hi}let's start small: one subject for 7 days. Tap "Start my 7-day plan" on Home and I'll set it up with you.` : `${hi}your calendar has ${todayCount} session${todayCount === 1 ? "" : "s"} today. Open "My calendar" to see the week, or plan all your subjects from there.`,
      suggestions: ["Start my 7-day plan", "What should I do today?"],
    };
  }
  return {
    builtWith: "rules",
    reply: chapters === 0 ? `${hi}I teach best from your own notes. Add a chapter, or try a ready one on Home, and ask me anything about it.` : `${hi}I'm here. Ask me about any topic in your chapters, or tell me what feels hard today.`,
    suggestions: ["Explain my weakest topic", "What should I do today?", "I feel stressed"],
  };
}
