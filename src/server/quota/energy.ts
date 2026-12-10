/**
 * Daily energy, Pro smart-answer, and monthly video quotas.
 *
 * Responsibility: the numeric caps for each tier. Spending a unit is a
 * repository insert; this module only answers "how many are left?"
 *
 * Energy is spent when Dhi *builds* something: a study plan (⚡1) or a
 * generated material (⚡1). Reading a PDF, answering a check, flipping a
 * flashcard, and chatting do not spend energy. Uploading a PDF is free
 * so a student can bring their own notes on a fresh day.
 *
 * Pro smart answers are a separate counter. Every completed Dhi reply
 * (model or the on-device tutor) spends one, up to the daily cap.
 * Chatting never spends energy, and building a plan never spends a Pro answer.
 *
 * Caps:
 *   energy     free 3   / pro 30  / ultra 100   per Kolkata day
 *   pro answer free 5   / pro 80  / ultra 200   per Kolkata day
 *   video      free 1   / pro 8   / ultra 30    per Kolkata month
 */

import type { PlanTierId } from "@/types/api";

export const ENERGY_LIMITS: Record<PlanTierId, number> = {
  free: 3,
  pro: 30,
  ultra: 100,
};

export const PRO_ANSWER_LIMITS: Record<PlanTierId, number> = {
  free: 5,
  pro: 80,
  ultra: 200,
};

export const VIDEO_LIMITS: Record<PlanTierId, number> = {
  free: 1,
  pro: 8,
  ultra: 30,
};

export const PLAN_ENERGY_COST = 1;
export const MATERIAL_ENERGY_COST = 1;

export function quotaRemaining(limit: number, used: number): number {
  return Math.max(0, limit - Math.max(0, used));
}

export function canSpend(limit: number, used: number, cost: number): boolean {
  return cost <= quotaRemaining(limit, used);
}
