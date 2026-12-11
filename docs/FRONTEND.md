# Frontend

The marketing site and the workspace do not share a layout. Root `src/app/layout.tsx` loads Fraunces (marketing headings) and Plus Jakarta Sans (everything else) and the skip link. `(marketing)` adds the warm header and footer. `(workspace)` paints `.workspace`: soft UI (neumorphism) on cool grey, see [decisions/0006](decisions/0006-soft-ui.md). New students go through the welcome chat first ([decisions/0005](decisions/0005-welcome-and-student-profile.md)).

## Routes

| Path | Screen |
| --- | --- |
| `/` | Landing. Sample plan stays on the page. Start Free goes to `/app`. |
| `/login` | Continue as the demo student, or email OTP when Better Auth is on. |
| `/app/welcome` | Welcome chat: Dhi asks name, class, hard subjects, struggles, day, exam feelings, study time, language. Shown until finished. |
| `/app` | Home. Greeting, soft upload panel, four doors (plan, 2-min explainer — soon, notes, ask Dhi), weakest topic, courses. |
| `/app/profile` | Student ID, today's usage, progress, what Dhi knows (editable), settings, sign out. |
| `/app/courses` | Course list. |
| `/app/courses/[courseId]` | Course map. |
| `/app/courses/[courseId]/probe` | Placement check. Sidebar hidden. |
| `/app/courses/[courseId]/plan` | Sequential plan. |
| `/app/courses/[courseId]/session/[sessionId]` | Learn with Dhi (cards → warm-up → chat). |
| `/app/courses/[courseId]/exam` | Short practice paper. |
| `/app/plans`, `/app/plans/new` | Plan list and the 4-step wizard. |
| `/app/exams` | Exam list. |
| `/app/videos` | Monthly preview. |
| `/app/leaderboard` | Bronze league. |
| `/app/upload` | PDF upload. |
| `/app/artifacts/[id]` | Flashcards, quiz, or study guide. Nav hidden. |

Demo course: `/app/courses/c0ffee00-0000-4000-8000-000000000001`. Seeded deck: `/app/artifacts/c0ffee00-0000-4000-8000-000000000021`.

## Shell

`src/components/app/shell.tsx` fetches `GET /api/v1/me` and listens for `dhirise:refresh` and `dhirise:toast`.

- Desktop sidebar: Home, Courses, Study plan, Practice exams, League, plus a Go Pro card and the profile.
- Mobile: the same five items in a floating bottom bar.
- Header: streak and energy pills, Upload PDF.

Focus routes (`/probe`, `/session/`, `/app/artifacts/`) drop the chrome so the task fills the screen.

## State

There is no client store. Each screen fetches its route on mount. Mutations post JSON (or `FormData` for upload) through `src/components/app/api.ts` and then navigate or reload. Chat uses `streamChat` for the SSE body.

## Course map

`CourseMap` reads `GET /api/v1/courses/:id/map`.

- Header: exam badge, countdown and course title; segmented tabs (Topics, Study plan, Level check, Mock exam).
- Mastery card: one message and **Fix weakest topic** (opens a learn session).
- Topics sorted weakest first. Each row has one action (Learn / Practice / Review) and a "⋯" menu with Ask Dhi, Quiz, Flashcards, Study guide. Creating a missing one opens the material modal (1 energy) and posts `POST /api/v1/courses/:id/materials`.
- Side card: short Ask Dhi suggestions that open a chat with `?q=`.

## Learn with Dhi

`LearnSession` reads `GET /api/v1/dhi/sessions/:id`. Full screen, with steps Read → Warm-up → Learn in the header and an English/Hinglish toggle.

1. Read: concept cards with progress dots, then Start warm-up (`POST .../stage` `{ stage: "warmup" }`).
2. Warm-up: large choice buttons plus "I don't know yet". Feedback shows the explanation, the **Common mix-up** for a wrong choice (`mixUp`), and a page chip.
3. Chat: the first student line is sent automatically (warm-up score, or `?q=`). Messages glide in, a typing indicator shows while waiting, a caret shows while streaming. Quick replies (simpler, example, quiz me, language) follow the last answer. The composer grows; Enter sends, Shift+Enter adds a line. `[[term]]` renders as an underlined inline control; its popover offers "How does it connect?" and "Explain it simply". Citation chips open the source viewer. Finish posts `POST /api/v1/dhi/artifacts/:sessionId/plan-session-done`.

## Flashcards

Tap (or Space) flips. "Still learning" / "Got it" grade the card (arrow keys still work). A wrong card in the first pass is replayed once. Each grade posts `POST /api/v1/artifacts/:id/review`.

## Tokens

Workspace colours are Tailwind theme tokens in `src/app/globals.css`: `canvas`, `surface`, `hairline`, `chip`, `fg`/`fg-2`/`fg-3`, `sun` (primary action), `indigo` (secondary), `mint` (progress, correct), `clay` (needs work), `danger`. Use the tokens, not raw hex. Icons come from `Icon` in `src/components/app/marks.tsx`. Motion classes: `rise-in`, `msg-in`, `typing-dot`, `live-caret`, `press`. Rationale: [decisions/0001](decisions/0001-light-student-ui.md).
