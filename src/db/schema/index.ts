/**
 * Schema barrel.
 *
 * Drizzle Kit points here (`drizzle.config.ts`). Application code should
 * import tables from `@/db/schema` on the server only. These modules are
 * pure definitions — they do not open a connection — but they must not be
 * imported from client components or they will ship into the browser bundle.
 */
export { EMBEDDING_DIMENSIONS } from "./columns";
export {
  activityEnum,
  documentSourceEnum,
  documentStatusEnum,
  examTrackEnum,
  languageModeEnum,
  messageRoleEnum,
  planStatusEnum,
  planTierEnum,
  taskStatusEnum,
  xpKindEnum,
} from "./enums";
export { users } from "./users";
export { courses } from "./courses";
export { documents } from "./documents";
export { concepts } from "./concepts";
export { studyPlans, studyTasks } from "./study-plans";
export { dhiMessages, dhiSessions, type StoredCitation } from "./dhi-sessions";
export { flashcards } from "./flashcards";
export { mastery } from "./mastery";
export { energyEvents, xpEvents } from "./xp-events";
export {
  conceptsRelations,
  coursesRelations,
  dhiMessagesRelations,
  dhiSessionsRelations,
  documentsRelations,
  energyEventsRelations,
  flashcardsRelations,
  masteryRelations,
  studyPlansRelations,
  studyTasksRelations,
  usersRelations,
  xpEventsRelations,
} from "./relations";
