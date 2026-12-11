# Dhi's AI architecture

How DHIRISE turns a student's material into a course, and how Dhi gets smarter
about each student over time. Read this before touching anything under
`src/server/ai/`, `src/server/dhi/` or the upload service.

**Principle:** the language model is never retrained by us. Dhi "learns" because
the system around the model records how each student learns, keeps the best
teaching material per topic, and gives that context to the model on every call.
Everything the model returns is validated before it is stored.

---

## 1. Ingestion: any material in, a clean course out

Students upload very different things: NCERT chapters, coaching modules,
question banks, typed notes, and photos or scans of handwritten notes, in
English, Hindi or a mix. One pipeline handles all of them.

```
PDF upload  (POST /api/v1/documents/upload → src/server/services/upload.ts)
   │
   ├─ 1. Text layer ............ src/server/pdf/parse.ts (unpdf)
   │
   ├─ 2. OCR for image pages ... src/server/ai/ocr.ts
   │      pages with < 40 chars of text (scans, photos, handwriting) and pages
   │      whose text layer is garbled, e.g. Hindi with vowel signs out of order
   │      (src/server/pdf/text-quality.ts)
   │      → copied into small PDFs with pdf-lib (5 pages per call)
   │      → sent to a vision model as a file part → transcription per page
   │      (Hindi kept in Devanagari, diagrams described in one line, unreadable
   │       words marked [unclear]; nothing is summarised or "corrected")
   │
   ├─ 3. AI course builder ..... src/server/ai/course-builder.ts
   │      pages split into batches (≤16k chars / ≤14 pages), 3 calls in flight
   │      → per batch: topics grouped by meaning, summary, key terms,
   │        misconceptions, 4–6 exam-style questions with explanations,
   │        source page and a note for every wrong choice
   │
   ├─ 4. Validate + merge ...... src/server/ai/course-schema.ts  (pure, tested)
   │      drop anything malformed, merge topics that continue across batches,
   │      re-place MCQ answers so they are not biased to one letter
   │
   ├─ 5. Quality gate .......... src/server/ai/quality-gate.ts (+ quality-rules.ts)
   │      rule checks, then an AI examiner keeps / fixes / drops each question
   │      against its source page (docs/QUALITY.md)
   │
   └─ 6. Store ................. course, document (+ build_report), pages (incl. OCR text),
          concepts (+ misconceptions), questions (+ choice_notes)

Steps 1–5 are one function, `ingestPdf()` in src/server/ai/ingest.ts, used by
the upload service and by the test set (eval/), so tests measure exactly
what students get.
```

### Fallback (an upload never fails because of the AI)

| Situation | What happens |
| --- | --- |
| No AI key | Rule-based extractor (`src/server/pdf/concepts.ts`) + template questions (`src/server/pdf/questions.ts`). Scanned PDFs are rejected with a clear message. |
| Key set, every AI call fails | Same rule-based path. `builtWith: "rules"` in the upload response. |
| AI topic has fewer than 2 valid questions | Rule-based questions top that topic up. |
| OCR batch fails | Those pages keep their (empty) text; the rest of the upload continues. |

### What the validator enforces (`course-schema.ts`)

- MCQ: exactly 4 distinct choices, no "all/none/both of the above".
- True/false: choices exactly `["True", "False"]`.
- `answerIndex` points at a real choice; `sourcePage` is inside the batch.
- `choiceNotes[answerIndex]` is always `null`.
- Duplicate prompts are dropped; ≤ 24 topics per course, ≤ 8 questions per topic.

### Prompt design (`course-builder.ts → systemPrompt`)

- One topic per distinct process or idea; merge only true duplicates ("X" + "X – step by step" + its table = one topic).
- Short notes usually give 3–5 topics, a chapter 6–12. If a single-batch upload comes back with fewer topics than expected (about one per 900 characters, max 5), the builder asks once more with that count (`expectedTopics`).
- Skip covers, index, preface, ads, answer-key pages.
- Questions test understanding, are supported by the pages, and use the
  exam style of the course's track (NEET, JEE, CBSE, ICSE, UPSC, university).
- Language follows the material; mixed Hindi-English → simple English, key terms as written.

### Limits and cost

| Setting | Value | Where |
| --- | --- | --- |
| Max upload | 12 MB | `upload.ts` `MAX_BYTES` |
| OCR pages per upload | 40 | `ocr.ts` `OCR_PAGE_LIMIT` |
| AI course pages per upload | 200 | `course-builder.ts` `AI_PAGE_LIMIT` |
| Upload route timeout | 300 s | `upload/route.ts` `maxDuration` |

Rough cost with `gpt-4o-mini`: ₹1–3 for a 10–20 page PDF; handwritten pages
cost more (vision). A 150-page book can take 1–2 minutes to build.

### Configuration

| Env var | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI key (used when OpenRouter is not set). |
| `OPENROUTER_API_KEY` | Optional; takes priority over OpenAI. |
| `OPENAI_MODEL` / `OPENROUTER_MODEL` | Model for chat (default `gpt-4o-mini`). |
| `AI_INGEST_MODEL` | Optional override for OCR + course building only (e.g. `gpt-4o` for messy handwriting). Must accept PDF file input. |
| `OPENAI_BASE_URL` | Optional OpenAI-compatible endpoint (Azure OpenAI, a proxy). |
| `QUALITY_DASHBOARD_TOKEN` | Enables `GET /api/v1/quality` (docs/QUALITY.md). |

---

## 2. Knowing the student (live now)

The welcome chat (`/app/welcome`) stores who the student is in
`student_profiles`. `profileForPrompt()` in `src/server/services/profile.ts`
turns it into two or three lines added to every Dhi chat prompt: what to call
them, class/board/goal, hard subjects, what they struggle with and how to
adapt, a busy day (shorter steps), exam nerves (calm, encouraging, never
mention it unless they do). School name and email never go to the model.
See [decisions/0005](decisions/0005-welcome-and-student-profile.md).

## 2b. Mistake tagging (live now)

Every AI-built question stores `choice_notes`: for each wrong choice, the
misunderstanding it reveals. When a student answers wrong, the warm-up, level
check, quiz and mock exam return `mixUp` (`src/server/services/feedback.ts`)
and the UI shows **"Common mix-up: …"** under the explanation.

Each topic also stores `misconceptions` (2–4 common wrong beliefs). These are
the vocabulary the student memory (phase 1b) will record against.

---

## 3. Roadmap

| Phase | What | Status | Needs |
| --- | --- | --- | --- |
| 1a | AI course builder, OCR for scans/handwriting, mistake tagging | **Done** | AI key |
| 1b | Student memory: record each student's mix-ups, weak topics, best explanation style, study habits; a short profile Dhi reads before every reply | Next | AI key |
| 2 | Semantic search over the student's pages (pgvector embeddings) so Dhi finds pages by meaning | Planned | Neon/Postgres + embeddings |
| 3 | Shared teaching notes per topic learned from all students (anonymised) + automatic plan rebalancing | Planned | Phases 1–2, real usage |
| 4 | Measure which explanations work; parent/teacher view | Planned | Live students |

### Privacy (most users are under 18)

- Student memory stores **learning** patterns only (topics, mix-ups, pace,
  preferred explanation style). Never personal, health or emotional details.
- Shared teaching notes are aggregated and anonymised; no student is named.
- Parents (and the student) must be able to see and delete the profile.

---

## 4. Keeping quality high

Never fix problems one PDF at a time. The quality gate, the test set
(`pnpm eval`), the Report button and the quality numbers are described in
[QUALITY.md](QUALITY.md).

## 5. How to test

- Unit tests: `pnpm test` — `tests/ai-course-builder.test.ts` covers
  validation, merging, OCR page splitting, the full upload with a mocked
  model (handwritten → OCR → AI course → mix-ups) and the fallback.
- By hand: set `OPENAI_API_KEY` in `.env.local`, run `pnpm dev`, upload a
  typed PDF and a photo/scan of handwritten notes. The toast says how many
  pages were read as handwriting and how many topics were built.

## 6. Database changes (run once on Postgres)

`concepts.misconceptions jsonb not null default '[]'`,
`questions.choice_notes jsonb`, `documents.build_report jsonb` and the
`question_reports` table were added. On Postgres run
`pnpm exec drizzle-kit push` after pulling. The JSON store needs nothing:
older rows simply have no notes.
