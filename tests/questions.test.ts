/**
 * Question bank from an uploaded PDF: answers must not always sit at A, and
 * a "False" item must really be false.
 */
import { describe, expect, it } from "vitest";

import { negate, placeAnswer, questionsFromConcepts } from "@/server/pdf/questions";

describe("negate", () => {
  it("negates auxiliaries", () => {
    expect(negate("RuBisCO is the most abundant enzyme in the world.")).toBe("RuBisCO is not the most abundant enzyme in the world.");
    expect(negate("Mitochondria are the site of aerobic respiration.")).toBe("Mitochondria are not the site of aerobic respiration.");
  });

  it("negates common third-person verbs", () => {
    expect(negate("The Calvin cycle occurs in the stroma of the chloroplast.")).toBe(
      "The Calvin cycle does not occur in the stroma of the chloroplast.",
    );
    expect(negate("In photorespiration RuBisCO binds oxygen instead of carbon dioxide.")).toBe(
      "In photorespiration RuBisCO does not bind oxygen instead of carbon dioxide.",
    );
  });

  it("removes an existing negation", () => {
    expect(negate("Glucose is not split in the matrix.")).toBe("Glucose is split in the matrix.");
  });

  it("returns null instead of an unchanged true sentence", () => {
    expect(negate("Kranz anatomy in maize leaves surrounds the veins.")).toBeNull();
  });
});

describe("placeAnswer", () => {
  it("keeps every choice and points at the answer", () => {
    const placed = placeAnswer("right", ["a", "b", "c"], "some prompt");
    expect(placed.choices).toHaveLength(4);
    expect(placed.choices[placed.answerIndex]).toBe("right");
    expect([...placed.choices].sort()).toEqual(["a", "b", "c", "right"]);
  });

  it("is stable for the same key and spreads across keys", () => {
    expect(placeAnswer("x", ["a", "b", "c"], "k1")).toEqual(placeAnswer("x", ["a", "b", "c"], "k1"));
    const positions = new Set(Array.from({ length: 40 }, (_, i) => placeAnswer("x", ["a", "b", "c"], `prompt ${i}`).answerIndex));
    expect(positions.size).toBeGreaterThan(2);
  });
});

describe("questionsFromConcepts", () => {
  const concepts = [
    {
      title: "Light reaction",
      summary:
        "The light reaction takes place in the grana of the chloroplast. Photolysis of water releases oxygen as a by-product of the light reaction.",
      pageStart: 1,
    },
    {
      title: "Calvin cycle",
      summary:
        "The Calvin cycle occurs in the stroma of the chloroplast every time. RuBisCO fixes carbon dioxide into 3-phosphoglycerate in the stroma.",
      pageStart: 2,
    },
    {
      title: "Photorespiration",
      summary:
        "Photorespiration is a wasteful process that occurs in C3 plants. In photorespiration RuBisCO binds oxygen instead of carbon dioxide.",
      pageStart: 3,
    },
  ];

  it("never marks an unchanged source sentence as False", () => {
    const sources = concepts.flatMap((concept) => concept.summary.split(/(?<=\.)\s+/));
    for (const question of questionsFromConcepts(concepts)) {
      if (question.format === "true_false" && question.answerIndex === 1) {
        expect(sources).not.toContain(question.prompt);
      }
    }
  });

  it("does not put every MCQ answer at A", () => {
    const mcqs = questionsFromConcepts(concepts).filter((question) => question.format === "mcq");
    for (const question of mcqs) expect(question.choices[question.answerIndex]).toBe(question.explanation);
    expect(new Set(mcqs.map((question) => question.answerIndex)).size).toBeGreaterThan(1);
  });
});
