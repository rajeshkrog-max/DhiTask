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
  difficultyEnum,
  documentSourceEnum,
  documentStatusEnum,
  energyReasonEnum,
  eventOutcomeEnum,
  eventSourceEnum,
  examTrackEnum,
  languageModeEnum,
  learnStageEnum,
  materialKindEnum,
  messageRoleEnum,
  planGoalEnum,
  planStatusEnum,
  planTierEnum,
  questionFormatEnum,
  questionPoolEnum,
  taskStatusEnum,
  xpKindEnum,
} from "./enums";
export { users } from "./users";
export { authAccounts, authSessions, authVerifications } from "./auth";
export { courses } from "./courses";
export { documents } from "./documents";
export { documentPages } from "./document-pages";
export { concepts } from "./concepts";
export { studyPlans, studyTasks } from "./study-plans";
export { dhiMessages, dhiSessions, type StoredCitation } from "./dhi-sessions";
export { learnStates } from "./learn-states";
export { materials, type GuideSection } from "./materials";
export { questions } from "./questions";
export { questionReports } from "./question-reports";
export { studentProfiles } from "./student-profiles";
export { flashcards } from "./flashcards";
export { mastery } from "./mastery";
export { conceptEvents } from "./concept-events";
export { placementAttempts, type PlacementAnswer } from "./placements";
export { energyEvents, xpEvents } from "./xp-events";
export { leagueRivals, videoGrants } from "./league";
export {
  conceptsRelations,
  coursesRelations,
  dhiMessagesRelations,
  dhiSessionsRelations,
  documentsRelations,
  energyEventsRelations,
  flashcardsRelations,
  conceptEventsRelations,
  documentPagesRelations,
  learnStatesRelations,
  leagueRivalsRelations,
  masteryRelations,
  materialsRelations,
  placementAttemptsRelations,
  questionsRelations,
  studyPlansRelations,
  videoGrantsRelations,
  studyTasksRelations,
  usersRelations,
  xpEventsRelations,
} from "./relations";
