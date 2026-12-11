/**
 * Offline Dhi tutor: replies follow the question, stay inside the PDF, and
 * never nest [[term]] markers.
 */
import { describe, expect, it } from "vitest";

import { composeSocraticReply } from "@/server/dhi/socratic";

const concepts = [
  { id: "c1", title: "The Calvin Cycle", summary: "", terms: ["The Calvin", "RuBisCO", "stroma"], pageStart: 2 },
];
const pages = [
  {
    documentId: "d1",
    documentTitle: "photosynthesis",
    page: 2,
    text: "The Calvin Cycle The Calvin cycle occurs in the stroma of the chloroplast. RuBisCO is the most abundant enzyme in the world. Carbon dioxide is fixed into 3-phosphoglycerate by RuBisCO.",
  },
  {
    documentId: "d1",
    documentTitle: "photosynthesis",
    page: 3,
    text: "Photorespiration is a wasteful process that occurs in C3 plants. Kranz anatomy in C4 plants reduces photorespiration.",
  },
];

function reply(userText: string, language: "english" | "hinglish" = "english") {
  return composeSocraticReply({ language, userText, concepts, pages });
}

describe("composeSocraticReply", () => {
  it("never nests term markers", () => {
    const { body } = reply("Where does the Calvin cycle happen?");
    expect(body).not.toMatch(/\[\[[^\]]*\[\[/);
  });

  it("answers from the sentence that matches the question", () => {
    expect(reply("Which enzyme is the most abundant?").body).toContain("most abundant enzyme");
    expect(reply("What does Kranz anatomy do?").citations.map((citation) => citation.page)).toContain(3);
  });

  it("gives different replies to different questions", () => {
    expect(reply("Which enzyme is the most abundant?").body).not.toBe(reply("What does Kranz anatomy do?").body);
  });

  it("says so when the question is not in the notes", () => {
    const answer = reply("What is the capital of France?");
    expect(answer.body).toContain("could not find that in your notes");
    expect(answer.citations).toHaveLength(0);
  });

  it("opens the topic for a generic ask", () => {
    const answer = reply("explain this simply", "hinglish");
    expect(answer.citations.length).toBeGreaterThan(0);
  });
});

describe("short science terms", () => {
  it("matches three-letter terms such as ATP", () => {
    const answer = composeSocraticReply({
      language: "english",
      userText: "How is ATP made?",
      concepts,
      pages: [{ documentId: "d1", documentTitle: "bio", page: 4, text: "ATP synthase uses the proton gradient to make ATP. Water forms at the end." }],
    });
    expect(answer.body).toContain("ATP synthase");
    expect(answer.body).not.toContain("could not find");
  });
});
