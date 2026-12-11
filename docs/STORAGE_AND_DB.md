# Storage and database

Both sides expose one interface. The process picks an implementation once, from env, in `getRepository()` and `getStorage()`.

## Database

`src/db/repository.ts` is `DhiriseRepository`. Callers never branch on the driver.

| Mode | When | Where |
| --- | --- | --- |
| JSON | `DATABASE_URL` unset | `data/dhirise.json` (override the directory with `DHIRISE_DATA_DIR`). File version 2. Mismatch reseeds. Writes are atomic and serialized in-process. |
| Postgres | `DATABASE_URL` set | Drizzle. `concepts.embedding` is `vector(1536)`. Enable `CREATE EXTENSION IF NOT EXISTS vector;` once. |

`getDb()` throws if it is called without `DATABASE_URL`. The JSON path never calls it.

### Tables

Existing Milestone 1 tables stay: `users`, `courses`, `documents`, `concepts`, `mastery`, `study_plans`, `study_tasks`, `flashcards`, `xp_events`, `energy_events`, `dhi_sessions`, `dhi_messages`.

Added for this milestone:

| Table | Holds |
| --- | --- |
| `document_pages` | Extracted text, one row per page. |
| `questions` | MCQ and true/false. `pool` is placement, warmup, both, or exam. `material_id` is null for the course bank. |
| `materials` | A generated deck, quiz, or guide (`guide` is jsonb). |
| `concept_events` | One graded answer. `dedupe_key` is unique per user. |
| `learn_states` | Stage (`cards`, `warmup`, `chat`, `done`) and warm-up progress for a session. |
| `placements` | Attempt plus the `asked` jsonb log. |
| `league_rivals` | Seeded Bronze rows. The signed-in XP is computed, not stored here. |
| `video_grants` | Monthly video uses. |
| `auth_sessions`, `auth_accounts`, `auth_verifications` | Better Auth. Unused in demo mode. |

`concepts.terms` is `jsonb` string[]. `concepts.misconceptions` (jsonb string[]) and `questions.choice_notes` (jsonb, one note per choice, null for the right one) are written by the AI course builder; older rows have none. `documents.build_report` (jsonb) records how each course was built (docs/QUALITY.md). `question_reports` holds students' "Report" flags (one per student per question). `student_profiles` holds the welcome-chat answers and the public student ID (`DR-XXXXXX`), one row per user ([decisions/0005](decisions/0005-welcome-and-student-profile.md)). After pulling these changes, run `pnpm exec drizzle-kit push` once on Postgres. `energy_events.ref_id` plus `used_on` is unique so a plan or material cannot charge twice. Flashcards gained `material_id` and `tested_concept`.

### Seed

`src/db/seed.ts` inserts the same rows for both adapters: Rajesh, Biology — NEET / Class 12, three topics (Glycolysis 58%, Krebs 93%, electron transport 0%), a 3-card glycolysis deck, and league rivals. The study plan is not in the seed. `prepareWorkspace` builds it.

## Storage

`src/storage/types.ts` is `put`, `get`, and `presign`.

| Mode | When | Where |
| --- | --- | --- |
| Local | any R2 var missing | `data/blobs`. Presign is an HMAC (`BETTER_AUTH_SECRET`, or `dhirise-local-dev-signing`) checked by `/api/v1/storage/local-put` and `local-get`. |
| R2 | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` all set | S3-compatible presigned PUT. The object key is stored on `documents.storage_key`. Bytes never go in Postgres. |

PDF text uses `unpdf` (`extractText`, pages not merged). No native canvas. The demo PDF is a small PDF 1.4 built in `src/storage/minimal-pdf.ts`.

## Env

Copy `.env.example` to `.env.local`. None of these are required for `pnpm dev`.

| Variable | Effect when set |
| --- | --- |
| `DATABASE_URL` | Drizzle + Postgres instead of the JSON file. |
| `DHIRISE_DATA_DIR` | Directory for the JSON file, blobs, and `last-otp.txt`. |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | R2. All four, or the local adapter stays. |
| `OPENROUTER_API_KEY` or `OPENAI_API_KEY` | Model for chat and optional concept titles. Optional `OPENROUTER_MODEL` / `OPENAI_MODEL`. |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | With `DATABASE_URL`, email OTP. Local OTP is written to `data/last-otp.txt` outside production and is never returned. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google, only if Better Auth is already on. |

`/data` is gitignored.
