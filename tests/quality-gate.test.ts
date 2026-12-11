/**
 * Quality gate: rule checks (no AI) and the AI reviewer with a mocked model.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatChem } from "@/lib/chem";
import { applyRules, hasDuplicateChoices } from "@/server/ai/quality-rules";

vi.mock("server-only", () => ({}));

const base = {
  format: "mcq" as const,
  prompt: "What is the overall equation for photosynthesis?",
  choices: ["6O2 + C6H12O6 → 6CO2 + 6H2O", "C6H12O6 + 6O2 → 6CO2 + 6H2O", "6H2O + light → 6O2", "6CO2 + 6H2O + light energy → C6H12O6 + 6O2"],
  answerIndex: 3,
  explanation: "It shows how carbon dioxide and water become glucose and oxygen.",
  sourcePage: 1,
  choiceNotes: ["Confuses respiration with photosynthesis", "Same as respiration", "Leaves out CO2", null],
};

describe("formatChem", () => {
  it("adds subscripts to real formulas only", () => {
    expect(formatChem("6CO2 + 6H2O → C6H12O6 + 6O2")).toBe("6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂");
    expect(formatChem("ATP, NADPH, G3P, Class 12, page 2, 3-PGA")).toBe("ATP, NADPH, G3P, Class 12, page 2, 3-PGA");
  });
});

describe("duplicate choices", () => {
  it("catches the same equation with terms swapped", () => {
    expect(hasDuplicateChoices(base.choices)).toBe(true);
  });
  it("does not treat a reversed reaction as a duplicate", () => {
    expect(hasDuplicateChoices(["6CO2 + 6H2O → C6H12O6 + 6O2", "C6H12O6 + 6O2 → 6CO2 + 6H2O", "Water → oxygen", "Light → heat"])).toBe(false);
  });
  it("catches reordered words", () => {
    expect(hasDuplicateChoices(["In the stroma of the chloroplast", "Chloroplast stroma", "Thylakoid", "Cytoplasm"])).toBe(true);
  });
});

describe("applyRules", () => {
  it("drops questions with duplicate options", () => {
    expect(applyRules(base)).toEqual({ question: null, issues: ["duplicate_choices"] });
  });

  it("drops questions about 'your notes'", () => {
    expect(applyRules({ ...base, prompt: "Which statement matches your notes on light reactions?", choices: ["A1", "B1", "C1", "D1"] }).question).toBeNull();
  });

  it("makes the explanation name the right answer and formats formulas", () => {
    const fixed = applyRules({ ...base, choices: ["Glucose → CO2", "Water only", "6H2O + light → 6O2", base.choices[3]!] });
    expect(fixed.issues).toContain("explanation_missing_answer");
    expect(fixed.question?.explanation.startsWith("Correct answer: 6CO₂ + 6H₂O")).toBe(true);
    expect(fixed.question?.choices[3]).toBe("6CO₂ + 6H₂O + light energy → C₆H₁₂O₆ + 6O₂");
  });
});

describe("runQualityGate", () => {
  afterEach(() => {
    delete process.env.OPENAI_API_KEY;
    vi.unstubAllGlobals();
  });

  it("applies keep / fix / drop and counts issues", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    const good = { ...base, choices: ["Glucose → CO2", "Water only", "6H2O + light → 6O2", base.choices[3]!], explanation: "Correct: carbon dioxide and water make glucose." };
    const topics = [
      {
        title: "Overview",
        summary: "Photosynthesis makes glucose from carbon dioxide and water using light energy.",
        pageStart: 1,
        pageEnd: 1,
        terms: [],
        misconceptions: [],
        questions: [
          good,
          { ...good, prompt: "Where is oxygen released from?", explanation: "Correct: water is split." },
          { ...good, prompt: "Which gas is used up?", explanation: "Correct: carbon dioxide." },
        ],
      },
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reviews: [
                      { id: "t0q0", verdict: "keep", issues: [] },
                      { id: "t0q1", verdict: "drop", issues: ["not_supported"] },
                      {
                        id: "t0q2",
                        verdict: "fix",
                        issues: ["multiple_correct"],
                        fixed: { ...good, prompt: "Which gas does a leaf take in for photosynthesis?", choices: ["Oxygen", "Carbon dioxide", "Nitrogen", "Hydrogen"], answerIndex: 1, explanation: "Correct: carbon dioxide is taken in." },
                      },
                    ],
                  }),
                },
              },
            ],
          }),
        ),
      ),
    );
    const { runQualityGate } = await import("@/server/ai/quality-gate");
    const result = await runQualityGate(topics, new Map([[1, "Photosynthesis uses CO2 and water."]]), "neet");
    expect(result.topics[0]!.questions.map((question) => question.prompt)).toEqual([
      "What is the overall equation for photosynthesis?",
      "Which gas does a leaf take in for photosynthesis?",
    ]);
    expect(result.report).toMatchObject({ questionsIn: 3, kept: 1, fixed: 1, dropped: 1, unreviewed: 0, issues: { not_supported: 1, multiple_correct: 1 } });
  });

  it("keeps rule-checked questions when the reviewer is down", async () => {
    process.env.OPENAI_API_KEY = "test-key";
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 503 })));
    const { runQualityGate } = await import("@/server/ai/quality-gate");
    const good = { ...base, choices: ["Glucose → CO2", "Water only", "6H2O + light → 6O2", base.choices[3]!] };
    const result = await runQualityGate(
      [{ title: "Overview", summary: "Photosynthesis makes glucose from carbon dioxide and water.", pageStart: 1, pageEnd: 1, terms: [], misconceptions: [], questions: [good] }],
      new Map([[1, "text"]]),
      "neet",
    );
    expect(result.topics[0]!.questions).toHaveLength(1);
    expect(result.report.unreviewed).toBe(1);
  }, 15_000);
});
