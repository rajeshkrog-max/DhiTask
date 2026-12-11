# Changelog

What changed, when, and why. Newest first. One entry per pull request or
meaningful commit. Link the decision record when a choice had trade-offs.

Format: **date — title** (commit), then *Why*, *What changed*, *How to verify*.

---

## 2026-12-11 — Subjects → chapters, 7-day trial, calendar, prepared notes

**Why.** The app felt like a pile of features. Students are already
overwhelmed; the product must organise their study calmly. See
[PRODUCT_FLOW.md](PRODUCT_FLOW.md).

**What changed.**
- New students start empty: no sample Biology course (JSON store v3 resets old local data).
- Subjects → chapters → files. Uploads land in a subject (picked or detected) and can be added to an existing chapter; duplicate files are caught.
- Three ready chapters to try Dhi (Physics, Chemistry, Biology; `src/server/samples/chapters.ts`, 60 hand-checked questions).
- 7-day trial conversation (`/app/plan/start`), day-level calendar with animation (`/app/calendar`), full planner (`/app/plan/all`: exam date, rest days, weak subjects, +/− days per chapter, week-1 report), missed sessions roll forward. Nothing is locked.
- Chapter page: micro-topic path (Learn → Flashcards → Test), strong/weak only after testing, milestone celebration.
- Prepared notes (`/app/notes`): personal notes in the app; PDF download marked Pro.
- Talk to Dhi (`/app/dhi`): free conversation; Learn no longer starts with a quiz.
- Names typed in capitals are tidied. New nav: Home, Subjects, Calendar, Notes, Dhi.
- DB: `courses.status|sample_id|prepared_at|prepared_notes`, `study_plans.kind`, `student_profiles.study_time|focus_minutes|trial|roadmap`. Run `pnpm exec drizzle-kit push` on Postgres.

**How to verify.** `pnpm test` (new `roadmap.test.ts`, `study-flow.test.ts`).

---

## 2026-12-11 — Welcome chat, profile page, soft UI

**Why.** New students landed on a busy dashboard, Dhi knew nothing about
them, and there was no profile, usage view, student ID or sign out. The look
felt generic. The first minute should feel like meeting Dhi.

**What changed.**
- Welcome chat `/app/welcome` (decision [0005](decisions/0005-welcome-and-student-profile.md)):
  14 short questions with varied wording, chips, reactions, then the student
  ID and a personal "how I'll help". Shown until finished.
- `student_profiles` table / JSON `studentProfiles`, public ID `DR-XXXXXX`,
  `GET/PUT /api/v1/me/profile`, `GET /api/v1/me/usage`, `me.onboarded`.
- Dhi's chat prompt now includes the student profile (`profileForPrompt`).
- `/app/profile`: ID, today's usage, progress and 7-day XP, editable
  "What Dhi knows about you", language, study time, redo welcome, sign out.
- New home: greeting by name, soft upload panel (drag and drop, exam
  pre-picked from the profile), four doors (plan, 2-min explainer — marked
  Soon, notes, ask Dhi), weakest topic, courses. Shared `UploadPanel` also
  powers `/app/upload`.
- Soft UI (decision [0006](decisions/0006-soft-ui.md)): neumorphic tokens and
  `.neu*` / `.sun-key` utilities; Plus Jakarta Sans replaces Nunito; shell
  `overflow-x-clip` fixes sticky header.

**How to verify.** `pnpm test` (new `tests/student-profile.test.ts`). Delete
`data/dhirise.json` or use Profile → "Redo the welcome chat", open `/app`:
you land in the welcome chat; finish it, see your ID, home greets you by the
name you chose, `/app/profile` shows your answers. On Postgres run
`pnpm exec drizzle-kit push` once.

---

## 2026-12-11 — Roadmap against the original blueprint

**Why.** The first draft of DHIRISE was planned from a reverse-engineering
dossier of StudyPDF. The team needs one place that says what is done, what is
missing and in which order we build it.

**What changed.** New [ROADMAP.md](ROADMAP.md): status table against the
blueprint, build order (several files per course + concept graph first, then
student memory + spaced review, plan updates, semantic search, personalised
animations, launch readiness) and an identity check (landing page still uses
the blueprint's marigold and aurora; restyle before launch).

---

## 2026-12-11 — Quality system: gate, test set, Report button, numbers

**Why.** Fixing AI output by looking at individual PDFs does not scale and
causes regressions. The system now checks and measures quality by itself.

**What changed.**
- Quality gate on every upload: `quality-rules.ts` (duplicate options incl.
  reordered equations, meta prompts, explanation names the answer, formula
  subscripts) and `quality-gate.ts` (AI examiner: keep / fix / drop).
- `ingest.ts`: the pipeline as one function used by upload and the test set;
  writes a build report to `documents.build_report`.
- Garbled text layers (e.g. Hindi with vowel signs out of order, unmapped
  fonts) are detected (`pdf/text-quality.ts`) and read by OCR.
- Test set `eval/`: 8 sample PDFs, expectations, 0–100 scoring, baseline
  comparison; `pnpm eval`.
- "Report" link under every practice question; `POST /api/v1/questions/:id/report`;
  reported questions are hidden for that student; `question_reports` table.
- `GET /api/v1/quality` (token-protected) aggregates the numbers.
- General prompt rules: distinct options, explanation starts with the answer,
  formulas with subscripts; Dhi's chat prompt now asks for short, simple,
  example-led replies and gentle correction. New-course message on the course page.
- `OPENAI_BASE_URL` and `QUALITY_DASHBOARD_TOKEN` env vars.

**How to verify.** `pnpm test` (64 tests). With a key: `pnpm eval`, then
`EVAL_SAVE_BASELINE=1 pnpm eval` once to save the first baseline.
**Postgres.** `pnpm exec drizzle-kit push`.
**Decision.** [0004](decisions/0004-quality-system.md). **Guide.** [QUALITY.md](QUALITY.md).

---

## 2026-12-11 — AI builder: split notes into proper topics

**Why.** First real test (2-page photosynthesis notes) produced a single topic,
"Photosynthesis Overview". One topic makes progress, "study next" and the plan useless.

**What changed.**
- Prompt: one topic per distinct process or idea; short notes usually 3-5
  topics, a chapter 6-12; merge only true duplicates.
- Safety net in `course-builder.ts`: for a single-batch upload, if the model
  returns fewer topics than expected (about one per 900 characters, max 5),
  ask once more with the expected count and keep the better split.
- Course page copy: "across this topic" instead of "across all 1 topics".

**How to verify.** `pnpm test` ("topic split safety net"). Upload the same
notes again: expect 3-4 topics.

---

## 2026-12-11 — AI course builder, handwriting OCR and mistake tagging

**Why.** With an AI key the chat was smart, but courses were still built by
simple rules: too many overlapping topics (8 instead of ~4 for a 2-page note)
and weak questions ("Which statement matches your notes on…", fragments like
"It does not happen in the stroma"). Students will also upload scanned and
handwritten notes, which have no text layer and were rejected.

**What changed.**
- New `src/server/ai/`: `client.ts` (one JSON client for OpenAI/OpenRouter,
  retry once), `ocr.ts` (vision transcription of image-only pages),
  `course-builder.ts` (batched AI course building), `course-schema.ts`
  (validation + merging, pure).
- `upload.ts` pipeline: text layer → OCR for image pages → AI builder →
  rule-based fallback. Response adds `builtWith` and `ocrPages`.
- Schema: `concepts.misconceptions`, `questions.choice_notes`.
- Warm-up, level check, quiz and mock exam return `mixUp`; the UI shows
  "Common mix-up: …" on wrong answers.
- Upload screen copy mentions handwritten notes; upload route `maxDuration` 300 s.
- New dependency: `pdf-lib` (copy image pages into small PDFs for OCR).

**How to verify.** `pnpm test` (tests/ai-course-builder.test.ts). By hand: set
`OPENAI_API_KEY`, upload a typed PDF and a scan of handwritten notes.

**Decisions.** [0002](decisions/0002-ai-course-builder.md), [0003](decisions/0003-ocr-with-pdf-file-input.md).
**Postgres.** Run `pnpm exec drizzle-kit push` once for the two new columns.

---

## 2026-12-11 — Student app redesign: bright, calm, focused (168cd07)

**Why.** The dark workspace felt like an admin panel: too many equal buttons,
mixed fonts, emoji icons, a stale "content slides" notice, and a 0% ring next
to a 50% bar. Students need one obvious next step on every screen.

**What changed.**
- Light palette tokens in `globals.css` (`canvas`, `surface`, `fg`, `sun`,
  `indigo`, `mint`, `clay`…), one font (Nunito), stroke icon set in `marks.tsx`.
- Home: "Today's mission" card with one Start button. Course page: one
  mastery message, topics weakest-first with one action, extras in a menu.
- Dhi chat: full-screen, steps (Read → Warm-up → Learn), message motion,
  typing indicator, live caret, quick replies, auto-growing composer.
- Study plan as a timeline; restyled level check, flashcards, quiz, exam,
  league, upload, login, source viewer. Videos and Share left the navigation.
- Dynamic routes read `params` inside `<Suspense>` (cacheComponents warning).
- Offline tutor matches 3-letter science terms (ATP, DNA).

**How to verify.** `pnpm dev`, open `/app`, a course, a Dhi session (desktop and phone width).

**Decision.** [0001](decisions/0001-light-student-ui.md).

---

## 2026-12-11 — Review fixes before merge (c7583ad)

**Why.** Code review and a live test of PR #2 found bugs a student would hit.

**What changed.**
- PDF upload returned 500 for every file (unpdf detached the buffer). Parse a copy.
- MCQ answers were always option A; generated questions now place answers on a stable spread.
- `negate()` returned true sentences unchanged but graded them "False"; it now handles more verbs and skips sentences it cannot negate.
- Nested `[[[[term]]]]` markers in Dhi replies; offline replies now follow the question.
- Energy could be overspent by parallel requests; `spendEnergy` is atomic.
- Removed `POST /api/v1/concept-events` (let the browser fake "correct" answers).
- Upload rejects past exam dates.

**How to verify.** `pnpm test` (tests/questions, socratic, energy-race, pdf-parse).

**Still open (before going live).** `/api/v1/storage/local-get` has no auth
check; a missing auth env silently signs everyone in as the demo user.
