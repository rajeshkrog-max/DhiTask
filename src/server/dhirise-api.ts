/**
 * Inert implementation of `DhiriseApi`.
 *
 * Route handlers in a later milestone should call this module (once the
 * methods do real work) rather than talking to Drizzle from the UI.
 * The landing page does not import this file. Each method returns the
 * standard failure envelope so callers can branch on `result.ok`.
 */
import "server-only";

import type { ApiResult, DhiriseApi } from "@/types/api";

function notReady<T>(message: string): ApiResult<T> {
  return {
    ok: false,
    error: { code: "not_implemented", message },
  };
}

export const dhiriseApi: DhiriseApi = {
  async createCourse() {
    return notReady("Courses are not wired yet.");
  },
  async createDocument() {
    return notReady("Document upload is not wired yet.");
  },
  async getStudyPlan() {
    return notReady("Study plans are still the in-page sample.");
  },
  async openDhiSession() {
    return notReady("Dhi sessions are not wired yet.");
  },
  async sendDhiMessage() {
    return notReady("Dhi messaging is not wired yet.");
  },
  async reviewFlashcard() {
    return notReady("Flashcard reviews are not wired yet.");
  },
  async getMastery() {
    return notReady("Mastery scores are not wired yet.");
  },
  async getEnergy() {
    return notReady("Daily energy is not wired yet.");
  },
};
