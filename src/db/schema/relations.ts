/**
 * Drizzle relations for typed `db.query` joins.
 *
 * Nothing in Milestone 1 executes a query. The map is here so the first
 * repository function can `db.query.studyPlans.findFirst({ with: { tasks: true } })`
 * without rediscovering the foreign keys.
 */
import { relations } from "drizzle-orm";

import { conceptEvents } from "./concept-events";
import { concepts } from "./concepts";
import { courses } from "./courses";
import { dhiMessages, dhiSessions } from "./dhi-sessions";
import { documentPages } from "./document-pages";
import { documents } from "./documents";
import { flashcards } from "./flashcards";
import { leagueRivals, videoGrants } from "./league";
import { learnStates } from "./learn-states";
import { mastery } from "./mastery";
import { materials } from "./materials";
import { placementAttempts } from "./placements";
import { questions } from "./questions";
import { studyPlans, studyTasks } from "./study-plans";
import { users } from "./users";
import { energyEvents, xpEvents } from "./xp-events";

export const usersRelations = relations(users, ({ many }) => ({
  courses: many(courses),
  documents: many(documents),
  studyPlans: many(studyPlans),
  dhiSessions: many(dhiSessions),
  flashcards: many(flashcards),
  mastery: many(mastery),
  xpEvents: many(xpEvents),
  energyEvents: many(energyEvents),
  materials: many(materials),
  conceptEvents: many(conceptEvents),
  placements: many(placementAttempts),
  videoGrants: many(videoGrants),
}));

export const coursesRelations = relations(courses, ({ one, many }) => ({
  user: one(users, { fields: [courses.userId], references: [users.id] }),
  documents: many(documents),
  concepts: many(concepts),
  studyPlans: many(studyPlans),
}));

export const documentsRelations = relations(documents, ({ one, many }) => ({
  user: one(users, { fields: [documents.userId], references: [users.id] }),
  course: one(courses, { fields: [documents.courseId], references: [courses.id] }),
  concepts: many(concepts),
  pages: many(documentPages),
  energyEvents: many(energyEvents),
}));

export const conceptsRelations = relations(concepts, ({ one, many }) => ({
  document: one(documents, { fields: [concepts.documentId], references: [documents.id] }),
  course: one(courses, { fields: [concepts.courseId], references: [courses.id] }),
  parent: one(concepts, {
    fields: [concepts.parentId],
    references: [concepts.id],
    relationName: "concept_tree",
  }),
  children: many(concepts, { relationName: "concept_tree" }),
  tasks: many(studyTasks),
  sessions: many(dhiSessions),
  flashcards: many(flashcards),
  mastery: many(mastery),
  questions: many(questions),
  conceptEvents: many(conceptEvents),
}));

export const studyPlansRelations = relations(studyPlans, ({ one, many }) => ({
  user: one(users, { fields: [studyPlans.userId], references: [users.id] }),
  course: one(courses, { fields: [studyPlans.courseId], references: [courses.id] }),
  tasks: many(studyTasks),
}));

export const studyTasksRelations = relations(studyTasks, ({ one }) => ({
  plan: one(studyPlans, { fields: [studyTasks.planId], references: [studyPlans.id] }),
  concept: one(concepts, { fields: [studyTasks.conceptId], references: [concepts.id] }),
}));

export const dhiSessionsRelations = relations(dhiSessions, ({ one, many }) => ({
  user: one(users, { fields: [dhiSessions.userId], references: [users.id] }),
  concept: one(concepts, { fields: [dhiSessions.conceptId], references: [concepts.id] }),
  document: one(documents, { fields: [dhiSessions.documentId], references: [documents.id] }),
  task: one(studyTasks, { fields: [dhiSessions.taskId], references: [studyTasks.id] }),
  messages: many(dhiMessages),
}));

export const dhiMessagesRelations = relations(dhiMessages, ({ one }) => ({
  session: one(dhiSessions, { fields: [dhiMessages.sessionId], references: [dhiSessions.id] }),
}));

export const documentPagesRelations = relations(documentPages, ({ one }) => ({
  document: one(documents, { fields: [documentPages.documentId], references: [documents.id] }),
}));

export const materialsRelations = relations(materials, ({ one, many }) => ({
  user: one(users, { fields: [materials.userId], references: [users.id] }),
  course: one(courses, { fields: [materials.courseId], references: [courses.id] }),
  concept: one(concepts, { fields: [materials.conceptId], references: [concepts.id] }),
  cards: many(flashcards),
  questions: many(questions),
}));

export const questionsRelations = relations(questions, ({ one }) => ({
  concept: one(concepts, { fields: [questions.conceptId], references: [concepts.id] }),
  material: one(materials, { fields: [questions.materialId], references: [materials.id] }),
}));

export const conceptEventsRelations = relations(conceptEvents, ({ one }) => ({
  user: one(users, { fields: [conceptEvents.userId], references: [users.id] }),
  concept: one(concepts, { fields: [conceptEvents.conceptId], references: [concepts.id] }),
  course: one(courses, { fields: [conceptEvents.courseId], references: [courses.id] }),
}));

export const learnStatesRelations = relations(learnStates, ({ one }) => ({
  session: one(dhiSessions, { fields: [learnStates.sessionId], references: [dhiSessions.id] }),
}));

export const placementAttemptsRelations = relations(placementAttempts, ({ one }) => ({
  user: one(users, { fields: [placementAttempts.userId], references: [users.id] }),
  course: one(courses, { fields: [placementAttempts.courseId], references: [courses.id] }),
}));

export const videoGrantsRelations = relations(videoGrants, ({ one }) => ({
  user: one(users, { fields: [videoGrants.userId], references: [users.id] }),
}));

export const leagueRivalsRelations = relations(leagueRivals, () => ({}));

export const flashcardsRelations = relations(flashcards, ({ one }) => ({
  user: one(users, { fields: [flashcards.userId], references: [users.id] }),
  concept: one(concepts, { fields: [flashcards.conceptId], references: [concepts.id] }),
  material: one(materials, { fields: [flashcards.materialId], references: [materials.id] }),
}));

export const masteryRelations = relations(mastery, ({ one }) => ({
  user: one(users, { fields: [mastery.userId], references: [users.id] }),
  concept: one(concepts, { fields: [mastery.conceptId], references: [concepts.id] }),
}));

export const xpEventsRelations = relations(xpEvents, ({ one }) => ({
  user: one(users, { fields: [xpEvents.userId], references: [users.id] }),
  concept: one(concepts, { fields: [xpEvents.conceptId], references: [concepts.id] }),
}));

export const energyEventsRelations = relations(energyEvents, ({ one }) => ({
  user: one(users, { fields: [energyEvents.userId], references: [users.id] }),
  document: one(documents, { fields: [energyEvents.documentId], references: [documents.id] }),
}));
