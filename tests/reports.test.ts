/**
 * "Report this question": ownership, hiding, and one report per student.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const dir = mkdtempSync(path.join(tmpdir(), "dhirise-reports-"));
process.env.DHIRISE_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("question reports", () => {
  it("hides a reported question for that student only, once", async () => {
    const { getRepository } = await import("@/db");
    const { DEMO_USER_ID } = await import("@/lib/demo-ids");
    const { reportQuestion, hideReported } = await import("@/server/services/reports");
    const { trySample } = await import("@/server/services/chapters");
    const repo = await getRepository();
    await trySample(DEMO_USER_ID, "sample-biology-nutrition");
    const [course] = await repo.listCourses(DEMO_USER_ID);
    const concepts = await repo.listConcepts(course!.id);
    const questions = await repo.listQuestionsForConcepts(concepts.map((concept) => concept.id));
    const target = questions[0]!;

    expect(await reportQuestion({ userId: "someone-else", questionId: target.id, reason: "wrong_answer" })).toMatchObject({ ok: false });

    expect(await reportQuestion({ userId: DEMO_USER_ID, questionId: target.id, reason: "two_correct", note: "B and C both fit" })).toEqual({ ok: true, data: { hidden: true } });
    expect(await reportQuestion({ userId: DEMO_USER_ID, questionId: target.id, reason: "confusing" })).toMatchObject({ ok: true });

    const visible = await hideReported(DEMO_USER_ID, questions);
    expect(visible.map((question) => question.id)).not.toContain(target.id);
    expect(visible).toHaveLength(questions.length - 1);
    expect(await hideReported("another-student", questions)).toHaveLength(questions.length);

    const all = await repo.listAllQuestionReports();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ reason: "two_correct", note: "B and C both fit", courseId: course!.id });
  });
});
