/**
 * Student profile: the welcome chat, the profile page and the usage tracker.
 *
 * Responsibility:
 * - `getStudentProfile` / `saveStudentProfile` read and write what Dhi
 *   learned in `/app/welcome` (validated against `src/lib/student-options`).
 * - Every student gets a short public ID (`DR-XXXXXX`) on first save. The
 *   internal key stays the user id; the code is what support and teachers see.
 * - `getUsage` adds up energy, smart answers, XP, streak and a 7-day activity
 *   strip from rows that already exist. Nothing new is tracked for it.
 * - `profileForPrompt` turns the profile into two or three lines for Dhi's
 *   system prompt, so replies fit the student (docs/AI_ARCHITECTURE.md).
 */
import "server-only";

import { randomInt } from "node:crypto";

import { z } from "zod";

import { getRepository } from "@/db";
import type { StudentProfileRecord, UserRecord } from "@/db/records";
import { kolkataDate, kolkataDateFromInstant, kolkataDayBounds } from "@/lib/dates";
import {
  BOARDS,
  DAILY_MINUTES,
  EXAM_FEELINGS,
  EXTRA_CLASSES,
  FOCUS_MINUTES,
  STUDY_TIMES,
  GRADES,
  HOMEWORK,
  SCHOOL_UNTIL,
  STRUGGLES,
  SUBJECTS,
  TARGET_EXAMS,
} from "@/lib/student-options";
import { fail, type ServiceResult } from "@/server/http";
import { ENERGY_LIMITS, PRO_ANSWER_LIMITS, quotaRemaining } from "@/server/quota/energy";
import { computeStreak, levelFromXp } from "@/server/quota/xp";

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

const optional = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values).nullable().optional();
const text = (max: number) => z.string().trim().max(max);
/** Subjects allow one custom entry each ("Sanskrit"), so they are free text, capped. */
const listOf = (max: number) => z.array(text(40).min(1)).max(max);

export const profileInputSchema = z.object({
  fullName: text(80).min(1, "Tell Dhi your name."),
  callName: text(40).min(1, "Tell Dhi what to call you."),
  grade: optional(GRADES),
  board: optional(BOARDS),
  targetExams: z.array(z.enum(TARGET_EXAMS)).max(TARGET_EXAMS.length).default([]),
  school: text(120).nullable().optional(),
  hardSubjects: listOf(SUBJECTS.length + 4).default([]),
  struggles: z.array(z.enum(STRUGGLES)).max(STRUGGLES.length).default([]),
  schoolUntil: optional(SCHOOL_UNTIL),
  extraClasses: optional(EXTRA_CLASSES),
  homeworkLoad: optional(HOMEWORK),
  examFeeling: optional(EXAM_FEELINGS),
  dailyMinutes: z.number().int().refine((value) => (DAILY_MINUTES as readonly number[]).includes(value), "Pick a daily study time.").default(60),
  language: z.enum(["english", "hinglish"]).optional(),
  studyTime: z.enum(STUDY_TIMES.map((item) => item.id) as [string, ...string[]]).nullable().optional(),
  focusMinutes: z.number().int().refine((value) => (FOCUS_MINUTES as readonly number[]).includes(value)).optional(),
  /** true from the welcome chat's last step; false from "redo the welcome chat". */
  finished: z.boolean().optional(),
});

export type ProfileInput = z.input<typeof profileInputSchema>;

export type ProfileDTO = Omit<StudentProfileRecord, "userId"> & { language: UserRecord["languageMode"]; email: string };

function toDto(profile: StudentProfileRecord, user: UserRecord): ProfileDTO {
  const { userId, ...rest } = profile;
  void userId;
  return { ...rest, language: user.languageMode, email: user.email };
}

/** "RAJESH DAS" or "rajesh das" → "Rajesh Das". Mixed case ("McKenzie", "Raj") is left as typed. */
export function properCase(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  if (trimmed !== trimmed.toUpperCase() && trimmed !== trimmed.toLowerCase()) return trimmed;
  return trimmed.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_, lead: string, letter: string) => lead + letter.toUpperCase());
}

export function makeStudentCode(): string {
  let code = "DR-";
  for (let index = 0; index < 6; index += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

async function freshCode(): Promise<string> {
  const repo = await getRepository();
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = makeStudentCode();
    if (!(await repo.studentCodeTaken(code))) return code;
  }
  throw new Error("Could not create a student ID.");
}

export async function getStudentProfile(user: UserRecord): Promise<ServiceResult<ProfileDTO | null>> {
  const repo = await getRepository();
  const profile = await repo.getStudentProfile(user.id);
  return { ok: true, data: profile ? toDto(profile, user) : null };
}

export async function saveStudentProfile(user: UserRecord, input: unknown): Promise<ServiceResult<ProfileDTO>> {
  const parsed = profileInputSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input", parsed.error.issues[0]?.message ?? "Check your answers.", 400);
  const value = parsed.data;
  const repo = await getRepository();
  const existing = await repo.getStudentProfile(user.id);
  const now = new Date().toISOString();
  const onboardedAt = value.finished === false ? null : value.finished ? (existing?.onboardedAt ?? now) : (existing?.onboardedAt ?? null);
  value.fullName = properCase(value.fullName);
  value.callName = properCase(value.callName);
  const record: StudentProfileRecord = {
    userId: user.id,
    studentCode: existing?.studentCode ?? (await freshCode()),
    fullName: value.fullName,
    callName: value.callName,
    grade: value.grade ?? null,
    board: value.board ?? null,
    targetExams: [...new Set(value.targetExams)],
    school: value.school?.trim() ? value.school.trim() : null,
    hardSubjects: [...new Set(value.hardSubjects)],
    struggles: [...new Set(value.struggles)],
    schoolUntil: value.schoolUntil ?? null,
    extraClasses: value.extraClasses ?? null,
    homeworkLoad: value.homeworkLoad ?? null,
    examFeeling: value.examFeeling ?? null,
    dailyMinutes: value.dailyMinutes,
    studyTime: value.studyTime === undefined ? (existing?.studyTime ?? null) : value.studyTime,
    focusMinutes: value.focusMinutes ?? existing?.focusMinutes ?? 25,
    trial: existing?.trial ?? null,
    roadmap: existing?.roadmap ?? null,
    onboardedAt,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await repo.upsertStudentProfile(record);
  const userPatch: Partial<UserRecord> = { name: value.fullName, updatedAt: now };
  if (value.language) userPatch.languageMode = value.language;
  await repo.updateUser(user.id, userPatch);
  const fresh = { ...user, ...userPatch } as UserRecord;
  return { ok: true, data: toDto(record, fresh) };
}

/** Change a few profile fields without the welcome-chat validation (planner settings). */
export async function patchStudentProfile(userId: string, patch: Partial<Pick<StudentProfileRecord, "studyTime" | "focusMinutes" | "trial" | "roadmap" | "dailyMinutes">>): Promise<void> {
  const repo = await getRepository();
  const existing = await repo.getStudentProfile(userId);
  const now = new Date().toISOString();
  const user = await repo.getUser(userId);
  const base: StudentProfileRecord = existing ?? {
    userId,
    studentCode: await freshCode(),
    fullName: user?.name ?? "Student",
    callName: user?.name ?? "Student",
    grade: null,
    board: null,
    targetExams: [],
    school: null,
    hardSubjects: [],
    struggles: [],
    schoolUntil: null,
    extraClasses: null,
    homeworkLoad: null,
    examFeeling: null,
    dailyMinutes: 60,
    onboardedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  await repo.upsertStudentProfile({ ...base, ...patch, updatedAt: now });
}

export type UsageDTO = {
  today: {
    energy: { used: number; limit: number; remaining: number };
    smartAnswers: { used: number; limit: number; remaining: number };
  };
  xp: number;
  level: number;
  streak: number;
  courses: number;
  questionsAnswered: number;
  correctRate: number | null;
  /** Last 7 Kolkata days, oldest first. `xp` is what the student earned that day. */
  week: { date: string; xp: number }[];
  memberSince: string;
};

export async function getUsage(user: UserRecord): Promise<ServiceResult<UsageDTO>> {
  const repo = await getRepository();
  const bounds = kolkataDayBounds();
  const [xpEvents, energy, smart, courses] = await Promise.all([
    repo.listXp(user.id),
    repo.listEnergy(user.id, bounds.usedOn),
    repo.countProMessages(user.id, bounds.from, bounds.to),
    repo.listCourses(user.id),
  ]);
  let answered = 0;
  let correct = 0;
  for (const course of courses) {
    const events = await repo.listConceptEvents(user.id, course.id);
    const graded = events.filter((event) => event.outcome !== "unknown");
    answered += graded.length;
    correct += graded.filter((event) => event.outcome === "correct").length;
  }
  const xp = xpEvents.reduce((sum, event) => sum + event.amount, 0);
  const byDay = new Map<string, number>();
  for (const event of xpEvents) {
    if (event.amount <= 0) continue;
    const day = kolkataDateFromInstant(event.createdAt);
    byDay.set(day, (byDay.get(day) ?? 0) + event.amount);
  }
  const today = kolkataDate();
  const week: UsageDTO["week"] = [];
  for (let back = 6; back >= 0; back -= 1) {
    const date = shiftDay(today, -back);
    week.push({ date, xp: byDay.get(date) ?? 0 });
  }
  const energyLimit = ENERGY_LIMITS[user.tier];
  const smartLimit = PRO_ANSWER_LIMITS[user.tier];
  return {
    ok: true,
    data: {
      today: {
        energy: { used: energy.length, limit: energyLimit, remaining: quotaRemaining(energyLimit, energy.length) },
        smartAnswers: { used: smart, limit: smartLimit, remaining: quotaRemaining(smartLimit, smart) },
      },
      xp,
      level: levelFromXp(xp).level,
      streak: computeStreak([...byDay.keys()], bounds.usedOn),
      courses: courses.length,
      questionsAnswered: answered,
      correctRate: answered === 0 ? null : Math.round((correct / answered) * 100),
      week,
      memberSince: user.createdAt,
    },
  };
}

function shiftDay(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/**
 * Two or three plain lines for Dhi's system prompt. Only what changes how Dhi
 * teaches: name, level, what is hard, time pressure, exam nerves. Never the
 * school name or email.
 */
export function profileForPrompt(profile: StudentProfileRecord | null): string | null {
  if (!profile) return null;
  const lines = [`Call the student "${profile.callName}".`];
  const level = [profile.grade, profile.board, profile.targetExams.filter((exam) => exam !== "Not sure yet").join("/")].filter(Boolean).join(", ");
  if (level) lines.push(`They are in ${level}.`);
  if (profile.hardSubjects.length > 0) lines.push(`Subjects they find hard: ${profile.hardSubjects.join(", ")}.`);
  if (profile.struggles.length > 0) lines.push(`What they struggle with: ${profile.struggles.join(", ").toLowerCase()}. Adapt to this (e.g. memory hooks for remembering, worked steps for numericals).`);
  const busy = profile.extraClasses && !["None"].includes(profile.extraClasses);
  if (busy || profile.homeworkLoad === "Heavy") lines.push("Their day is already full (school plus extra classes), so keep each step short.");
  if (profile.examFeeling === "Quite stressed" || profile.examFeeling === "Really scared") {
    lines.push("Exams make them anxious: be calm and encouraging, praise effort, and break work into small wins. Never mention their anxiety unless they do.");
  }
  return lines.join(" ");
}
