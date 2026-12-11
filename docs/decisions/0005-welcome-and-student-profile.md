# 0005 — Welcome chat and student profile

- **Status:** accepted
- **Date:** 2026-12-11

## Context

A new student landed straight on a dashboard full of numbers. Dhi knew only
their email, so every student got the same tone, pace and examples. There was
no profile page, no visible student ID, no usage tracker and no sign-out button.

## Decision

- **Welcome chat first.** Until a student finishes `/app/welcome`, the shell
  sends them there (`me.onboarded === false`). Dhi asks one short question at a
  time, in chat bubbles with chips: name, what to call them, class, board, goal
  exams, school (optional), hard subjects (multi + "other"), what is hard about
  studying, school day, extra classes, homework, how exams feel, daily study
  time, language. About one minute.
- **Feels like a conversation.** Each question has three wordings; a random
  seed per visit picks one. Dhi reacts to answers (e.g. long coaching hours →
  "I'll keep sessions short"; exam fear → reassurance and "talking to a parent
  or teacher helps too"). The order stays logical.
- **One profile row per student**: `student_profiles` (Postgres) /
  `studentProfiles` (JSON store), keyed by `user_id`, with a short public
  **student ID** `DR-XXXXXX` (no look-alike characters: no 0/O, 1/I/L).
  Option lists live in `src/lib/student-options.ts` and are validated on the
  server with zod (`src/server/services/profile.ts`).
- **Dhi uses it.** `profileForPrompt()` adds two or three lines to the chat
  system prompt: name to use, class/board/goal, hard subjects, struggles (with
  how to adapt), a busy day, exam nerves (be calm, never mention it unless the
  student does). The school name and email are never sent to the model.
- **Profile page** `/app/profile`: student ID (copy), today's usage (energy,
  smart answers), progress (level, streak, questions answered and % right,
  courses, 7-day XP bars), "What Dhi knows about you" (editable), settings
  (language, daily study time, redo the welcome chat, sign out).
- **Usage is computed, not tracked separately**: it sums rows that already
  exist (energy events, Pro messages, XP events, concept events).

## Consequences

- Run `pnpm exec drizzle-kit push` once on Postgres (new table).
- Existing students see the welcome chat once on their next visit.
- Exam feelings are wellbeing-adjacent data from (often) minors: shown only to
  the student, used only to soften tone, never in analytics or reports.
- Next: use `dailyMinutes` as the default in the study-plan wizard, and feed
  the profile into roadmap step 2 (student memory).
