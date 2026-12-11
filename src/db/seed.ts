/**
 * First-boot rows for the JSON store (and the Postgres seed).
 *
 * Only the local demo student is created. A new student starts with an
 * empty, calm workspace: no sample chapters, no progress, no plan
 * (docs/PRODUCT_FLOW.md, "nothing on screen the student did not create").
 * Ready-made chapters to try Dhi live in src/server/samples and are copied
 * into the student's subjects only when they pick one.
 */
import { DEMO_USER_ID } from "@/lib/demo-ids";
import type { StoreData } from "@/db/records";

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
  const store = emptyStore();
  store.users.push({
    id: DEMO_USER_ID,
    email: "student@local.dhirise",
    name: "Student",
    image: null,
    emailVerified: true,
    examTrack: null,
    languageMode: "english",
    tier: "free",
    timezone: "Asia/Kolkata",
    createdAt: stamp,
    updatedAt: stamp,
  });
  return store;
}
