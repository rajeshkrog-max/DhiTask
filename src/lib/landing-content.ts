/**
 * Copy and sample data for the marketing page.
 *
 * Edit text here rather than inside components. Dates are a fixed sample
 * (Thursday 10 Dec, exam 14 days later) so the preview does not depend on
 * the clock or a database.
 */
import type {
  ChatMessage,
  ExamTrack,
  FaqItem,
  FinishedDay,
  Flashcard,
  HowStep,
  LanguageMode,
  PlanNode,
  PricingTier,
  ScheduleRow,
} from "@/types/landing";

export const navLinks = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#exams", label: "Exams" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
] as const;

export const finishedDays: FinishedDay[] = [
  {
    id: "biomolecules",
    date: "Tue, 8 Dec",
    title: "Biomolecules",
    meta: "Learn with Dhi · 20 min",
  },
  {
    id: "enzymes",
    date: "Wed, 9 Dec",
    title: "Enzymes",
    meta: "Flashcards · 15 min",
  },
];

export const planNodes: PlanNode[] = [
  {
    id: "glycolysis",
    align: "start",
    kicker: "Today",
    title: "Glycolysis",
    meta: "Learn with Dhi · 20 min",
    kind: "learn",
    preview:
      "Dhi starts before the ten steps. You predict where the first ATP is spent, then check the payoff against the NCERT figure.",
    citation: "NCERT · p. 142",
  },
  {
    id: "citric-acid-cycle",
    align: "end",
    title: "Citric acid cycle",
    meta: "Learn with Dhi · 20 min",
    kind: "learn",
    preview:
      "Acetyl-CoA in, three NADH and one FADH₂ out. Dhi asks for the count before drawing the cycle.",
    citation: "NCERT · p. 154",
  },
  {
    id: "electron-transport",
    align: "start",
    title: "Electron transport chain",
    meta: "Flashcards · 15 min",
    kind: "flashcards",
    preview:
      "Twelve cards: Complexes I–IV, the proton gradient, and oxygen as the final acceptor. A second flip inside ten minutes awards no XP.",
    citation: "NCERT · p. 161",
  },
];

export const howSteps: HowStep[] = [
  {
    id: "upload",
    index: "01",
    title: "Upload any PDF",
    body: "An NCERT chapter, a coaching handout, or your own notes. Dhi reads the pages you actually have.",
    example: "NCERT Class 12 Biology, Chapter 14",
  },
  {
    id: "plan",
    index: "02",
    title: "Get a plan from the exam date",
    body: "Tell Dhi when the paper is. The plan counts backward, so the hard concepts land while you still have days to meet them again.",
    example: "Exam on 24 Dec · 14 days · 30 concepts",
  },
  {
    id: "master",
    index: "03",
    title: "Master it with Dhi",
    body: "A Socratic chat that cites the page, then flashcards spaced from how sure you were — not from how often you tapped.",
    example: "Glycolysis · p. 142 · then 12 cards",
  },
];

export const featureTabs = [
  {
    id: "plan" as const,
    label: "AI Study Plan",
    title: "Scheduled backward from the paper",
    body: "Dhi does not start at page one and hope you finish. You set the exam date. Hard, unread concepts land early. A missed day is reflowed — it is not piled onto the night before.",
    points: [
      "Each block is a concept, with a duration",
      "Missed work moves, it does not stack",
      "The same plan the hero card is previewing",
    ],
  },
  {
    id: "dhi" as const,
    label: "Learn with Dhi",
    title: "Dhi asks, then shows the page",
    body: "Lessons are a short Socratic chat. Every claim Dhi leans on carries the page it came from, so you can check the PDF instead of trusting a paraphrase.",
    points: [
      "Citations like NCERT · p. 142",
      "English or Hinglish, same source pages",
      "Stops when the concept is yours, not when the chat is long",
    ],
  },
  {
    id: "cards" as const,
    label: "Flashcards",
    title: "Cards cut from the same pages",
    body: "After the chat, Dhi keeps a small deck. Tap the card to flip it. Spacing follows the grade you give, and a repeat tap inside the window does not mint XP.",
    points: [
      "Question on the front, page on the back",
      "Again, hard, good, easy — later, in the app",
      "This preview flips right here",
    ],
  },
  {
    id: "mastery" as const,
    label: "Mastery",
    title: "Memory cools. Farming does not pay.",
    body: "A concept you understood on Monday is not still at full marks on Friday. Mastery decays until you review it. XP is awarded once per real review, so a streak cannot be tapped into existence.",
    points: [
      "Score and decayed score are stored apart",
      "Repeat reviews in the window award +0 XP",
      "Streaks mark a return, they do not mint points",
    ],
  },
];

export const onTrackSchedule: ScheduleRow[] = [
  { id: "g", when: "Thu 10 Dec", title: "Glycolysis", detail: "Learn with Dhi · 20 min", tone: "today" },
  { id: "c", when: "Thu 10 Dec", title: "Citric acid cycle", detail: "Learn with Dhi · 20 min", tone: "next" },
  { id: "e", when: "Fri 11 Dec", title: "Electron transport chain", detail: "Flashcards · 15 min", tone: "next" },
  { id: "q", when: "Sat 12 Dec", title: "Mixed quiz", detail: "Payoff phase · 15 min", tone: "next" },
];

export const catchUpSchedule: ScheduleRow[] = [
  { id: "s", when: "Wed 9 Dec", title: "Enzymes", detail: "Skipped", tone: "skipped" },
  { id: "catch", when: "Thu 10 Dec", title: "Enzymes", detail: "Catch-up · 15 min", tone: "moved" },
  { id: "g2", when: "Thu 10 Dec", title: "Glycolysis", detail: "Shorter lesson · 15 min", tone: "today" },
  { id: "c2", when: "Fri 11 Dec", title: "Citric acid cycle", detail: "Moved forward a day", tone: "moved" },
];

export const chatThreads: Record<LanguageMode, ChatMessage[]> = {
  english: [
    {
      id: "e1",
      from: "dhi",
      text: "Before the step names — where does glucose enter the cell, and why is the first ATP spent at all?",
      citation: "NCERT · p. 142",
    },
    {
      id: "e2",
      from: "student",
      text: "GLUT brings it in. Phosphorylation traps it inside?",
    },
    {
      id: "e3",
      from: "dhi",
      text: "Yes. Hexokinase spends that ATP so glucose-6-phosphate cannot leak back out. That is the commitment. Ready for the split into triose phosphates?",
      citation: "NCERT · p. 145",
    },
  ],
  hinglish: [
    {
      id: "h1",
      from: "dhi",
      text: "Steps ratne se pehle — glucose cell mein enter kaise karta hai, aur pehla ATP spend kyun hota hai?",
      citation: "NCERT · p. 142",
    },
    {
      id: "h2",
      from: "student",
      text: "GLUT se aata hai. Phosphorylation use andar lock kar deta hai?",
    },
    {
      id: "h3",
      from: "dhi",
      text: "Bilkul. Hexokinase woh ATP lagata hai, glucose-6-phosphate wapas leak nahi karta. Yahi commitment step hai. Ab triose phosphates wali split?",
      citation: "NCERT · p. 145",
    },
  ],
};

export const flashcards: Flashcard[] = [
  {
    id: "atp",
    question: "What is the net ATP yield of glycolysis?",
    answer: "2 ATP net. Four are made and two are spent. NADH is produced as well.",
    citation: "NCERT · p. 146",
  },
  {
    id: "where",
    question: "Where does the citric acid cycle run?",
    answer: "In the mitochondrial matrix. The link reaction forms acetyl-CoA just before it.",
    citation: "NCERT · p. 155",
  },
  {
    id: "oxygen",
    question: "What is the final electron acceptor in the chain?",
    answer: "Oxygen. It accepts the electrons and forms water.",
    citation: "NCERT · p. 161",
  },
];

export const masteryRows = [
  { id: "gly", title: "Glycolysis", was: 91, now: 82 },
  { id: "cac", title: "Citric acid cycle", was: 74, now: 64 },
  { id: "etc", title: "Electron transport chain", was: 48, now: 41 },
];

export const exams: ExamTrack[] = [
  { id: "cbse", name: "CBSE", detail: "Boards and school terms" },
  { id: "icse", name: "ICSE", detail: "Council curriculum" },
  { id: "neet", name: "NEET", detail: "Biology, physics, chemistry" },
  { id: "jee", name: "JEE", detail: "Main and Advanced" },
  { id: "upsc", name: "UPSC", detail: "Prelims notes and revision" },
  { id: "university", name: "University", detail: "Semester papers" },
];

export const pricingTiers: PricingTier[] = [
  {
    id: "free",
    name: "Free",
    price: "₹0",
    cadence: "forever",
    description: "Enough to see if Dhi teaches the way you study.",
    materialsPerDay: 3,
    cta: "Start Free",
    features: [
      "3 materials / day",
      "Unlimited studying with Dhi",
      "1 active study plan",
      "English and Hinglish",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: "₹499",
    cadence: "per month",
    description: "For a full syllabus between now and the paper.",
    materialsPerDay: 30,
    featured: true,
    cta: "Choose Pro",
    features: [
      "30 materials / day",
      "Unlimited studying with Dhi",
      "A plan for every exam you add",
      "Mastery decay and streaks",
      "Page-cited answers",
    ],
  },
  {
    id: "ultra",
    name: "Ultra",
    price: "₹999",
    cadence: "per month",
    description: "For several exams, or a very heavy notes folder.",
    materialsPerDay: 100,
    cta: "Choose Ultra",
    features: [
      "100 materials / day",
      "Unlimited studying with Dhi",
      "Several exam plans at once",
      "First in line when it is busy",
      "Early access to new tools",
    ],
  },
];

export const faqs: FaqItem[] = [
  {
    id: "upload",
    question: "What can I upload?",
    answer:
      "A PDF, an NCERT chapter, or coaching notes. Dhi plans from the pages in the file. Photos of a whiteboard can wait — the first upload path is a document.",
  },
  {
    id: "hinglish",
    question: "Does Dhi teach in Hinglish?",
    answer:
      "Yes. Switch a lesson between English and Hinglish and the explanation changes. The page citation stays pointed at the same spot in your PDF. Try the toggle in the feature section.",
  },
  {
    id: "exams",
    question: "Which exams are covered?",
    answer:
      "CBSE, ICSE, NEET, JEE, UPSC, and university papers. The plan follows the date and the material you upload. DHIRISE is not affiliated with any board or the NTA.",
  },
  {
    id: "material",
    question: "What is a material, and what is energy?",
    answer:
      "A material is one file Dhi reads and turns into concepts. Daily energy is how many new materials you can add today: 3 on Free, 30 on Pro, 100 on Ultra. Studying what is already in the plan does not spend energy.",
  },
  {
    id: "farming",
    question: "How do streaks avoid farming?",
    answer:
      "XP is written once per real review. Opening the same session again inside the window awards +0, because the event key already exists. A streak marks that you came back on another day. It does not increase when you tap.",
  },
  {
    id: "privacy",
    question: "Is this preview collecting my notes?",
    answer:
      "No. This page is a local preview. The sample plan, the chat, and the flashcards are built into the site. Nothing you tap is uploaded, and there is no account yet.",
  },
];
