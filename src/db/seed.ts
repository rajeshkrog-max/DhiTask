/**
 * Zero-config Biology course.
 *
 * `createSeedStore` is the row set both repositories insert on first boot.
 * It does not build a study plan — `prepareWorkspace` in the server does
 * that with the same scheduler the wizard uses, so the seeded plan cannot
 * drift from the algorithm.
 *
 * Mastery matches the course map we reverse-engineered: Glycolysis 58%,
 * Link Reaction and Krebs Cycle 93%, Electron Transport 0%. The hero
 * therefore opens on electron transport. Exam date is 14 days out.
 */

import { addDays, kolkataDate } from "@/lib/dates";
import {
  DEMO_COURSE_ID,
  DEMO_DECK_ID,
  DEMO_DOC_ID,
  DEMO_STORAGE_KEY,
  DEMO_USER_ID,
  ETS_ID,
  GLYCOLYSIS_ID,
  KREBS_ID,
} from "@/lib/demo-ids";
import type { PageRecord, QuestionRecord, StoreData } from "@/db/records";
import { placeAnswer } from "@/server/pdf/questions";

export const DEMO_PAGE_TEXT: { page: number; text: string }[] = [
  {
    page: 1,
    text: [
      "Glycolysis",
      "Glycolysis is the first step of cellular respiration. It happens in the cytoplasm and splits one glucose into two pyruvates, with a net gain of 2 ATP and 2 NADH.",
      "Four ATP are produced and two ATP are invested, so the net gain is 2 ATP per glucose. This ATP comes from substrate-level phosphorylation.",
      "Link reaction",
      "The link reaction converts the two pyruvates into two acetyl-CoA molecules, releasing carbon dioxide and producing reduced NAD. It happens in the mitochondrial matrix.",
    ].join("\n"),
  },
  {
    page: 2,
    text: [
      "Krebs cycle",
      "The Krebs cycle happens in the mitochondrial matrix. In two turns, the Krebs cycle releases more carbon dioxide and produces ATP, NADH and FADH2.",
      "Electron transport",
      "The electron transport system uses NADH and FADH2 to build a proton gradient. Oxygen is the final electron acceptor. ATP synthase uses the gradient to produce most of the ATP.",
    ].join("\n"),
  },
];

function question(
  id: string,
  conceptId: string,
  sortOrder: number,
  format: QuestionRecord["format"],
  prompt: string,
  choices: string[],
  answerIndex: number,
  explanation: string,
  sourcePage: number,
): QuestionRecord {
  // Spread MCQ answers across A–D so the demo cannot be passed by always picking A.
  const placed =
    format === "mcq"
      ? placeAnswer(choices[answerIndex], choices.filter((_, index) => index !== answerIndex), `${id}|${prompt}`)
      : { choices, answerIndex };
  return {
    id,
    conceptId,
    materialId: null,
    pool: "both",
    format,
    prompt,
    choices: placed.choices,
    answerIndex: placed.answerIndex,
    explanation,
    sourcePage,
    sortOrder,
  };
}

function emptyStore(): StoreData {
  return {
    users: [],
    courses: [],
    documents: [],
    pages: [],
    concepts: [],
    questions: [],
    mastery: [],
    conceptEvents: [],
    xpEvents: [],
    energyEvents: [],
    questionReports: [],
    studentProfiles: [],
    plans: [],
    tasks: [],
    materials: [],
    cards: [],
    sessions: [],
    messages: [],
    learnStates: [],
    placements: [],
    rivals: [],
    videoGrants: [],
  };
}

export function createSeedStore(now: Date = new Date()): StoreData {
  const stamp = now.toISOString();
  const today = kolkataDate(now);
  const examDate = addDays(today, 14);
  const store = emptyStore();

  store.users.push({
    id: DEMO_USER_ID,
    email: "rajesh@local.dhirise",
    name: "Rajesh",
    image: null,
    emailVerified: true,
    examTrack: "neet",
    languageMode: "english",
    tier: "free",
    timezone: "Asia/Kolkata",
    createdAt: stamp,
    updatedAt: stamp,
  });

  store.courses.push({
    id: DEMO_COURSE_ID,
    userId: DEMO_USER_ID,
    title: "Biology — NEET / Class 12",
    examTrack: "neet",
    subject: "Biology",
    classLevel: "Class 12",
    examDate,
    createdAt: stamp,
    updatedAt: stamp,
  });

  store.documents.push({
    id: DEMO_DOC_ID,
    userId: DEMO_USER_ID,
    courseId: DEMO_COURSE_ID,
    title: "sample-neet-biology",
    source: "pdf",
    storageKey: DEMO_STORAGE_KEY,
    mimeType: "application/pdf",
    pageCount: 2,
    status: "ready",
    error: null,
    createdAt: stamp,
    updatedAt: stamp,
  });

  const pages: PageRecord[] = DEMO_PAGE_TEXT.map((page) => ({
    id: `c0ffee00-0000-4000-8000-00000000010${page.page}`,
    documentId: DEMO_DOC_ID,
    pageNumber: page.page,
    text: page.text,
  }));
  store.pages.push(...pages);

  store.concepts.push(
    {
      id: GLYCOLYSIS_ID,
      documentId: DEMO_DOC_ID,
      courseId: DEMO_COURSE_ID,
      parentId: null,
      title: "Glycolysis",
      summary:
        "Glycolysis is the first step of cellular respiration. It happens in the cytoplasm and splits one glucose into two pyruvates, with a net gain of 2 ATP and 2 NADH. Four ATP are produced and two ATP are invested. This ATP comes from substrate-level phosphorylation.",
      terms: ["Glycolysis", "cytoplasm", "pyruvate", "glucose", "ATP", "NADH", "substrate-level phosphorylation"],
      pageStart: 1,
      pageEnd: 1,
      sortOrder: 0,
      createdAt: stamp,
    },
    {
      id: KREBS_ID,
      documentId: DEMO_DOC_ID,
      courseId: DEMO_COURSE_ID,
      parentId: null,
      title: "Link Reaction and Krebs Cycle",
      summary:
        "The link reaction converts the two pyruvates into two acetyl-CoA molecules, releasing carbon dioxide and producing reduced NAD. The Krebs cycle happens in the mitochondrial matrix. In two turns it releases more carbon dioxide and produces ATP, NADH and FADH2.",
      terms: ["link reaction", "Krebs cycle", "mitochondrial matrix", "acetyl-CoA", "FADH2", "carbon dioxide"],
      pageStart: 1,
      pageEnd: 2,
      sortOrder: 1,
      createdAt: stamp,
    },
    {
      id: ETS_ID,
      documentId: DEMO_DOC_ID,
      courseId: DEMO_COURSE_ID,
      parentId: null,
      title: "Electron Transport System and ATP Production",
      summary:
        "The electron transport system uses NADH and FADH2 to build a proton gradient. Oxygen is the final electron acceptor. ATP synthase uses the gradient to produce most of the ATP.",
      terms: ["electron transport", "ATP synthase", "proton gradient", "oxygen", "oxidative phosphorylation"],
      pageStart: 2,
      pageEnd: 2,
      sortOrder: 2,
      createdAt: stamp,
    },
  );

  store.questions.push(
    question(
      "c0ffee00-0000-4000-8000-0000000000a1",
      GLYCOLYSIS_ID,
      0,
      "mcq",
      "Where does glycolysis happen?",
      ["Cytoplasm", "Mitochondrial matrix", "Nucleus", "Thylakoid"],
      0,
      "Glycolysis happens in the cytoplasm and splits one glucose into two pyruvates.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000a2",
      GLYCOLYSIS_ID,
      1,
      "mcq",
      "What is the net ATP gain of glycolysis per glucose?",
      ["2 ATP", "4 ATP", "32 ATP", "0 ATP"],
      0,
      "Four ATP are produced and two ATP are invested, so the net gain is 2 ATP per glucose.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000a3",
      GLYCOLYSIS_ID,
      2,
      "true_false",
      "Glycolysis splits one glucose into two pyruvates.",
      ["True", "False"],
      0,
      "The notes state that glycolysis splits one glucose into two pyruvates.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000a4",
      GLYCOLYSIS_ID,
      3,
      "mcq",
      "The ATP made during glycolysis comes from which process?",
      ["Substrate-level phosphorylation", "Oxidative phosphorylation", "Photophosphorylation", "Fermentation only"],
      0,
      "This ATP comes from substrate-level phosphorylation.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000a5",
      GLYCOLYSIS_ID,
      4,
      "true_false",
      "The net gain of glycolysis is 4 ATP per glucose.",
      ["True", "False"],
      1,
      "Four ATP are produced, but two are invested, so the net gain is 2 ATP.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000b1",
      KREBS_ID,
      0,
      "mcq",
      "Where do the link reaction and the Krebs cycle happen?",
      ["Mitochondrial matrix", "Cytoplasm", "Nucleolus", "Stroma"],
      0,
      "The link reaction and the Krebs cycle happen in the mitochondrial matrix.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000b2",
      KREBS_ID,
      1,
      "mcq",
      "The link reaction converts the two pyruvates into what?",
      ["Two acetyl-CoA molecules", "Two glucose molecules", "Oxygen", "FADH2 only"],
      0,
      "The link reaction converts the two pyruvates into two acetyl-CoA molecules, releasing carbon dioxide.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000b3",
      KREBS_ID,
      2,
      "true_false",
      "The link reaction releases carbon dioxide.",
      ["True", "False"],
      0,
      "The notes say the link reaction releases carbon dioxide and produces reduced NAD.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000b4",
      KREBS_ID,
      3,
      "mcq",
      "In two turns, the Krebs cycle produces which set?",
      ["ATP, NADH and FADH2", "Glucose and oxygen", "Only water", "Pyruvate only"],
      0,
      "In two turns, the Krebs cycle releases carbon dioxide and produces ATP, NADH and FADH2.",
      2,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000b5",
      KREBS_ID,
      4,
      "true_false",
      "The link reaction happens in the cytoplasm.",
      ["True", "False"],
      1,
      "The link reaction happens in the mitochondrial matrix, not the cytoplasm.",
      1,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000c1",
      ETS_ID,
      0,
      "mcq",
      "What is the final electron acceptor in the electron transport system?",
      ["Oxygen", "Glucose", "Pyruvate", "NADH"],
      0,
      "Oxygen is the final electron acceptor.",
      2,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000c2",
      ETS_ID,
      1,
      "mcq",
      "ATP synthase uses which gradient to produce most of the ATP?",
      ["Proton gradient", "Sodium gradient only", "Glucose gradient", "No gradient"],
      0,
      "ATP synthase uses the proton gradient to produce most of the ATP.",
      2,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000c3",
      ETS_ID,
      2,
      "true_false",
      "The electron transport system uses NADH and FADH2 to build a proton gradient.",
      ["True", "False"],
      0,
      "The notes state that NADH and FADH2 are used to build a proton gradient.",
      2,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000c4",
      ETS_ID,
      3,
      "mcq",
      "Most of the ATP from aerobic respiration is produced by which stage?",
      ["Electron transport and ATP synthase", "Glycolysis alone", "The link reaction alone", "Fermentation"],
      0,
      "ATP synthase uses the gradient built by electron transport to produce most of the ATP.",
      2,
    ),
    question(
      "c0ffee00-0000-4000-8000-0000000000c5",
      ETS_ID,
      4,
      "true_false",
      "Oxygen is produced by the electron transport system.",
      ["True", "False"],
      1,
      "Oxygen is the final electron acceptor. The chain does not produce it.",
      2,
    ),
  );

  const mastery = [
    { id: "c0ffee00-0000-4000-8000-0000000000d1", conceptId: GLYCOLYSIS_ID, score: 0.58, reviews: 4 },
    { id: "c0ffee00-0000-4000-8000-0000000000d2", conceptId: KREBS_ID, score: 0.93, reviews: 6 },
    { id: "c0ffee00-0000-4000-8000-0000000000d3", conceptId: ETS_ID, score: 0, reviews: 0 },
  ];
  for (const row of mastery) {
    store.mastery.push({
      id: row.id,
      userId: DEMO_USER_ID,
      conceptId: row.conceptId,
      score: row.score,
      decayedScore: row.score,
      reviewCount: row.reviews,
      lastReviewedAt: row.reviews > 0 ? stamp : null,
      createdAt: stamp,
      updatedAt: stamp,
    });
  }

  store.xpEvents.push({
    id: "c0ffee00-0000-4000-8000-0000000000e1",
    userId: DEMO_USER_ID,
    conceptId: null,
    kind: "adjustment",
    amount: 90,
    dedupeKey: "seed:rajesh:welcome",
    metadata: { note: "welcome" },
    createdAt: stamp,
  });

  store.materials.push({
    id: DEMO_DECK_ID,
    userId: DEMO_USER_ID,
    courseId: DEMO_COURSE_ID,
    conceptId: GLYCOLYSIS_ID,
    kind: "flashcards",
    title: "Glycolysis and ATP Yield",
    difficulty: "medium",
    note: "",
    proModel: false,
    guide: null,
    createdAt: stamp,
  });

  store.cards.push(
    {
      id: "c0ffee00-0000-4000-8000-000000000031",
      userId: DEMO_USER_ID,
      conceptId: GLYCOLYSIS_ID,
      materialId: DEMO_DECK_ID,
      front: "What is the net ATP gain of glycolysis per glucose, and why?",
      back: "The net gain is 2 ATP per glucose, because 4 ATP are produced and 2 ATP are invested.",
      testedConcept: "Substrate-level phosphorylation in glycolysis",
      sourcePage: 1,
      ease: 2.5,
      intervalDays: 0,
      dueOn: today,
      reps: 0,
      lapses: 0,
      createdAt: stamp,
    },
    {
      id: "c0ffee00-0000-4000-8000-000000000032",
      userId: DEMO_USER_ID,
      conceptId: GLYCOLYSIS_ID,
      materialId: DEMO_DECK_ID,
      front: "Where does glycolysis happen, and what does it split glucose into?",
      back: "Glycolysis happens in the cytoplasm and splits one glucose into two pyruvates.",
      testedConcept: "Location of glycolysis",
      sourcePage: 1,
      ease: 2.5,
      intervalDays: 0,
      dueOn: today,
      reps: 0,
      lapses: 0,
      createdAt: stamp,
    },
    {
      id: "c0ffee00-0000-4000-8000-000000000033",
      userId: DEMO_USER_ID,
      conceptId: GLYCOLYSIS_ID,
      materialId: DEMO_DECK_ID,
      front: "Besides ATP, what else is the net gain from glycolysis per glucose?",
      back: "A net gain of 2 NADH, along with the 2 ATP.",
      testedConcept: "NADH yield of glycolysis",
      sourcePage: 1,
      ease: 2.5,
      intervalDays: 0,
      dueOn: today,
      reps: 0,
      lapses: 0,
      createdAt: stamp,
    },
  );

  store.rivals.push(
    { id: "c0ffee00-0000-4000-8000-0000000000f1", displayName: "Ananya", xp: 420, streak: 6 },
    { id: "c0ffee00-0000-4000-8000-0000000000f2", displayName: "Vihaan", xp: 310, streak: 4 },
    { id: "c0ffee00-0000-4000-8000-0000000000f3", displayName: "Meera", xp: 240, streak: 3 },
    { id: "c0ffee00-0000-4000-8000-0000000000f4", displayName: "Arjun", xp: 180, streak: 2 },
    { id: "c0ffee00-0000-4000-8000-0000000000f5", displayName: "Sana", xp: 70, streak: 1 },
    { id: "c0ffee00-0000-4000-8000-0000000000f6", displayName: "Kabir", xp: 40, streak: 0 },
  );

  return store;
}
