/**
 * Zod schemas for `/api/v1` bodies.
 *
 * Routes call `parseBody` with one of these. Field names match the JSON the
 * workspace sends. Date fields are calendar days (`YYYY-MM-DD`), not instants.
 */
import { z } from "zod";

export const examTrackSchema = z.enum(["cbse", "icse", "neet", "jee", "upsc", "university"]);
export const goalSchema = z.enum(["short_quiz", "test", "final_exam", "just_learning"]);
export const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
export const languageSchema = z.enum(["english", "hinglish"]);

export const createCourseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  examTrack: examTrackSchema,
  subject: z.string().trim().min(2).max(80),
  classLevel: z.string().trim().max(40).optional(),
  examDate: daySchema,
});

export const planBuildSchema = z.object({
  courseId: z.string().min(1),
  goal: goalSchema,
  examDate: daySchema,
  dailyMinutes: z.number().int().min(30).max(300),
  activeWeekdays: z.array(z.number().int().min(0).max(6)).min(1),
});

export const placementAnswerSchema = z.object({
  attemptId: z.string().min(1),
  questionId: z.string().min(1),
  choice: z.union([z.number().int().min(0).max(3), z.literal("unknown")]),
});

export const chatSchema = z.object({
  sessionId: z.string().min(1),
  body: z.string().trim().min(1).max(4000),
  language: languageSchema.optional(),
  warmup: z.object({ correct: z.number().int().min(0), total: z.number().int().min(1) }).nullable().optional(),
});

export const materialSchema = z.object({
  conceptId: z.string().min(1).nullable().optional(),
  kind: z.enum(["flashcards", "quiz", "guide", "video"]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  count: z.number().int().min(3).max(20),
  note: z.string().max(500).optional().default(""),
  proModel: z.boolean().optional().default(false),
});

export const reviewSchema = z.object({
  cardId: z.string().min(1),
  grade: z.enum(["right", "wrong"]),
});

export const conceptEventSchema = z.object({
  conceptId: z.string().min(1),
  courseId: z.string().min(1),
  source: z.enum(["placement", "warmup", "flashcard", "quiz"]),
  outcome: z.enum(["correct", "incorrect", "unknown"]),
  itemId: z.string().min(1),
  dedupeKey: z.string().min(1).optional(),
});

export const openSessionSchema = z.object({
  conceptId: z.string().min(1),
  language: languageSchema.optional().default("english"),
  taskId: z.string().optional(),
  stage: z.enum(["cards", "chat"]).optional(),
});
