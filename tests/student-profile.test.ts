/**
 * Welcome chat → student profile: validation, the public student ID,
 * the onboarded flag, usage numbers and the lines Dhi's prompt gets.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const dir = mkdtempSync(path.join(tmpdir(), "dhirise-profile-"));
process.env.DHIRISE_DATA_DIR = dir;
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const answers = {
  fullName: "Aarav Sharma",
  callName: "Aaru",
  grade: "Class 11",
  board: "CBSE",
  targetExams: ["JEE"],
  school: "  DAV Public School ",
  hardSubjects: ["Physics", "Maths", "Physics", "Sanskrit"],
  struggles: ["Numericals and problem solving"],
  schoolUntil: "Till 3 pm",
  extraClasses: "3–4 hours",
  homeworkLoad: "Heavy",
  examFeeling: "Really scared",
  dailyMinutes: 60,
  language: "hinglish",
  finished: true,
};

describe("student profile", () => {
  it("makes codes like DR-7KQ2MX with no look-alike characters", async () => {
    const { makeStudentCode } = await import("@/server/services/profile");
    for (let index = 0; index < 50; index += 1) expect(makeStudentCode()).toMatch(/^DR-[2-9A-HJ-NP-Z]{6}$/);
  });

  it("rejects options that are not on the list and a missing name", async () => {
    const { getRepository } = await import("@/db");
    const { DEMO_USER_ID } = await import("@/lib/demo-ids");
    const { saveStudentProfile } = await import("@/server/services/profile");
    const user = (await (await getRepository()).getUser(DEMO_USER_ID))!;
    expect(await saveStudentProfile(user, { ...answers, grade: "Class 99" })).toMatchObject({ ok: false });
    expect(await saveStudentProfile(user, { ...answers, fullName: " " })).toMatchObject({ ok: false });
    expect(await saveStudentProfile(user, { ...answers, dailyMinutes: 45 })).toMatchObject({ ok: false });
    expect(await saveStudentProfile(user, null)).toMatchObject({ ok: false });
  });

  it("saves the welcome chat, keeps the ID, and marks the student onboarded", async () => {
    const { getRepository } = await import("@/db");
    const { DEMO_USER_ID } = await import("@/lib/demo-ids");
    const { saveStudentProfile, getStudentProfile } = await import("@/server/services/profile");
    const { getMe } = await import("@/server/services/workspace");
    const repo = await getRepository();
    const user = (await repo.getUser(DEMO_USER_ID))!;

    const before = await getMe();
    expect(before.ok && before.data.onboarded).toBe(false);

    const saved = await saveStudentProfile(user, answers);
    if (!saved.ok) throw new Error("save failed");
    expect(saved.data.school).toBe("DAV Public School");
    expect(saved.data.hardSubjects).toEqual(["Physics", "Maths", "Sanskrit"]);
    expect(saved.data.language).toBe("hinglish");
    const code = saved.data.studentCode;

    const after = await getMe();
    expect(after.ok && after.data.onboarded).toBe(true);
    expect(after.ok && after.data.user.callName).toBe("Aaru");
    expect(after.ok && after.data.user.name).toBe("Aarav Sharma");
    // Names typed in capitals are tidied.
    const shouty = await saveStudentProfile((await repo.getUser(DEMO_USER_ID))!, { ...answers, fullName: "RAJESH DAS", callName: "raj" });
    expect(shouty.ok && shouty.data.fullName).toBe("Rajesh Das");
    expect(shouty.ok && shouty.data.callName).toBe("Raj");

    // A settings edit (no `finished`) keeps the ID and the onboarded flag.
    await saveStudentProfile((await repo.getUser(DEMO_USER_ID))!, answers);
    const edited = await saveStudentProfile((await repo.getUser(DEMO_USER_ID))!, { ...answers, finished: undefined, dailyMinutes: 30 });
    expect(edited.ok && edited.data.studentCode).toBe(code);
    expect(edited.ok && edited.data.onboardedAt).not.toBeNull();

    // "Redo the welcome chat" clears the flag.
    await saveStudentProfile((await repo.getUser(DEMO_USER_ID))!, { ...answers, finished: false });
    const read = await getStudentProfile((await repo.getUser(DEMO_USER_ID))!);
    expect(read.ok && read.data?.onboardedAt).toBeNull();
    expect(read.ok && read.data?.studentCode).toBe(code);
  });

  it("gives Dhi short, useful lines and never the school name", async () => {
    const { profileForPrompt } = await import("@/server/services/profile");
    const line = profileForPrompt({
      userId: "u",
      studentCode: "DR-AAAAAA",
      fullName: "Aarav Sharma",
      callName: "Aaru",
      grade: "Class 11",
      board: "CBSE",
      targetExams: ["JEE"],
      school: "DAV Public School",
      hardSubjects: ["Physics"],
      struggles: ["Numericals and problem solving"],
      schoolUntil: "Till 3 pm",
      extraClasses: "3–4 hours",
      homeworkLoad: "Heavy",
      examFeeling: "Really scared",
      dailyMinutes: 60,
      onboardedAt: null,
      createdAt: "",
      updatedAt: "",
    })!;
    expect(line).toContain('"Aaru"');
    expect(line).toContain("Class 11, CBSE, JEE");
    expect(line).toContain("worked steps");
    expect(line).toContain("calm and encouraging");
    expect(line).not.toContain("DAV");
    expect(profileForPrompt(null)).toBeNull();
  });

  it("reports usage for today and a 7-day strip", async () => {
    const { getRepository } = await import("@/db");
    const { DEMO_USER_ID } = await import("@/lib/demo-ids");
    const { getUsage } = await import("@/server/services/profile");
    const user = (await (await getRepository()).getUser(DEMO_USER_ID))!;
    const usage = await getUsage(user);
    if (!usage.ok) throw new Error("usage failed");
    expect(usage.data.week).toHaveLength(7);
    expect(usage.data.today.energy.limit).toBeGreaterThan(0);
    expect(usage.data.courses).toBe(0);
    expect(usage.data.week[6]!.date > usage.data.week[0]!.date).toBe(true);
  });
});
