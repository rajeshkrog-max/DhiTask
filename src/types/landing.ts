/**
 * View models for the marketing page.
 *
 * These shapes are intentionally close to the future `StudyPlanDTO` in
 * `src/types/api.ts`, but they stay presentational: dates are already
 * formatted, and nothing here is loaded from Postgres.
 */

export type PlanActivity = "learn" | "flashcards";

export type PlanNode = {
  id: string;
  /** Which side of the winding path the node sits on. */
  align: "start" | "end";
  kicker?: string;
  title: string;
  meta: string;
  kind: PlanActivity;
  preview: string;
  citation: string;
};

export type FinishedDay = {
  id: string;
  date: string;
  title: string;
  meta: string;
};

export type FeatureId = "plan" | "dhi" | "cards" | "mastery";

export type ChatMessage = {
  id: string;
  from: "dhi" | "student";
  text: string;
  citation?: string;
};

export type LanguageMode = "english" | "hinglish";

export type Flashcard = {
  id: string;
  question: string;
  answer: string;
  citation: string;
};

export type ScheduleRow = {
  id: string;
  when: string;
  title: string;
  detail: string;
  tone: "today" | "next" | "moved" | "skipped";
};

export type FaqItem = {
  id: string;
  question: string;
  answer: string;
};

export type PricingTier = {
  id: "free" | "pro" | "ultra";
  name: string;
  price: string;
  cadence: string;
  description: string;
  materialsPerDay: number;
  featured?: boolean;
  cta: string;
  features: string[];
};

export type ExamTrack = {
  id: string;
  name: string;
  detail: string;
};

export type HowStep = {
  id: string;
  index: string;
  title: string;
  body: string;
  example: string;
};
