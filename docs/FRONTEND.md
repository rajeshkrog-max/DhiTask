# Frontend

The marketing site and the workspace do not share a layout. Root `src/app/layout.tsx` loads Fraunces and Nunito and the skip link. `(marketing)` adds the warm header and footer. `(workspace)` paints `.workspace` (dark, `#121212`).

## Routes

| Path | Screen |
| --- | --- |
| `/` | Landing. Sample plan stays on the page. Start Free goes to `/app`. |
| `/login` | Continue as the demo student, or email OTP when Better Auth is on. |
| `/app` | Home. Course cards, level, XP, streak. |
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

- Desktop sidebar: Dhi, Courses, Study plans, Practice exams, Videos, Leaderboard.
- Mobile: the same six items in a bottom bar.
- Header: `⚡` energy, `🔥` streak, Upload, Share.

Focus routes (`/probe`, `/app/artifacts/`) drop the chrome so the task fills the screen.

## State

There is no client store. Each screen fetches its route on mount. Mutations post JSON (or `FormData` for upload) through `src/components/app/api.ts` and then navigate or reload. Chat uses `streamChat` for the SSE body.

## Course map

`CourseMap` reads `GET /api/v1/courses/:id/map`.

- Hero: weakest topic, “This is where you are least sure…”, Practice (opens a learn session).
- Bar: course `% solid` and the exam countdown.
- Topics expand to a mastery ring, source badge, Check / Practice / Ask Dhi, and tiles for Quiz, Flashcards, Study guide, Video.
- Creating a missing tile opens the material modal (`⚡1`) and posts `POST /api/v1/courses/:id/materials`.
- Upload PDF sits in the course header and in the shell.

## Learn with Dhi

`LearnSession` reads `GET /api/v1/dhi/sessions/:id`.

1. Cards. Continue, then Start questions (`POST .../stage` `{ stage: "warmup" }`).
2. Warm-up. Choices plus “I don’t know”. Feedback is a green or red sheet with a citation chip. End card: “Warmed up: X of 5 correct”.
3. Chat. The first student line is sent automatically (warm-up score, or `?q=` from Ask Dhi). English / Hinglish is a toggle on the next message. `[[term]]` renders as an orange underlined button. The popover offers **Ask about it** and **Explain**. Citation chips call `useSource().open`, which loads `GET /api/v1/documents/:id/pages/:page` into the modal (zoom, previous, next, PDF download). Done posts `POST /api/v1/dhi/artifacts/:sessionId/plan-session-done`.

## Flashcards

Space flips. Left / the red button is Wrong. Right / the green button is Right. A wrong card in the first pass is replayed once. Each grade posts `POST /api/v1/artifacts/:id/review`.

## Tokens

Workspace surfaces use inline Tailwind: background `#121212`, cards `#1c1c1c`, gold `#f5c518`, concept orange `#f0a020`, correct `#143024`, wrong `#3a1616`. Marketing keeps the cream and marigold tokens in `globals.css`.
