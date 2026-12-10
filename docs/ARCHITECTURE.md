# DHIRISE architecture

Milestone 1 is a Next.js App Router site (TypeScript, Tailwind CSS v4) that can be developed without credentials. The landing page is static. The database schema, environment template, and API types are in the repo so the next milestone can wire them without moving folders around.

## Runtime boundary

```
Browser
  landing components  →  local state only
        │
        │  (later) fetch /api/v1/...
        ▼
Route handlers
  src/server/dhirise-api.ts   typed stub, returns not_implemented
  src/server/env.ts           reads secrets, throws only if you ask it to
        │
        ▼
src/db/index.ts  getDb()      throws today
src/db/schema    Drizzle      tables + pgvector column, no connection
        │
        ▼
PostgreSQL + pgvector, R2, OpenRouter, Better Auth, Razorpay
```

`pnpm dev` never reaches the bottom of that stack. Importing `src/db/index.ts` or `src/server/*` from a client component fails the build (`server-only`). Importing them from a server module does not open a socket: `getDb()` throws, and `readServerEnv()` returns whatever is present without requiring a full set.

## Folders

| Path | Responsibility |
| --- | --- |
| `src/app/page.tsx` | Composes the landing sections. No fetch. |
| `src/app/layout.tsx` | Fraunces + Nunito, header, footer, reduced-motion provider. |
| `src/app/api/v1/health/route.ts` | Only live route. Reports that the database and auth are not connected. |
| `src/components/landing` | Marketing UI. Sample plan, tabs, pricing, FAQ. |
| `src/components/ui` | Shared primitives. Keep these free of product copy. |
| `src/lib/landing-content.ts` | All marketing strings and the sample Biology plan. |
| `src/types/api.ts` | The HTTP envelope and DTOs. Change these when a column changes. |
| `src/types/landing.ts` | Presentational types for the page. |
| `src/db/schema` | Tables. Safe for Drizzle Kit to import. Do not import from client components — there is no `server-only` guard here, because Drizzle Kit loads this folder in plain Node. |
| `src/server` | Code that will talk to Postgres and vendors. |
| `drizzle.config.ts` | Points Kit at the schema. The fallback URL is a placeholder, not a live database. |

## Landing page

The page is light-only. Tokens are in `src/app/globals.css` (`marigold`, `cream`, `ink`, `forest`). Headings use Fraunces (SOFT axis). Body uses Nunito.

Interactions stay in the browser:

- The study-plan card (`study-plan-card.tsx`) measures its winding path from the node icons, so wrapping titles do not detach the line.
- `openSamplePlan()` scrolls to `#plan-preview` and dispatches `dhirise:open-sample`.
- Feature tabs are a roving `tablist`. The chat toggle swaps a static English thread for a static Hinglish thread. The flashcard is a CSS 3D flip.
- `MotionConfig reducedMotion="user"` plus a `prefers-reduced-motion` block in CSS.

Header, hero, and sections share `Container` (`max-w-6xl`, `px-5` / `sm:px-8`) so the logo and the headlines sit on one grid.

## Data model

Ids on `users` are `text` so they can be Better Auth ids later. Every other id is a UUID. Better Auth's `session` and `account` tables are not created here; add them with the auth adapter so the column names do not drift.

| Table | Role |
| --- | --- |
| `users` | Student, tier (`free` / `pro` / `ultra`), language, timezone `Asia/Kolkata`. |
| `courses` | One exam preparation. `exam_date` is what the scheduler counts backward from. |
| `documents` | Metadata for a PDF, NCERT chapter, or notes file. Bytes belong in R2 (`storage_key`). |
| `concepts` | A teachable idea, page range, optional parent, `vector(1536)` embedding. HNSW cosine index. |
| `study_plans` / `study_tasks` | The plan and the nodes on the path (date, activity, duration, status). |
| `dhi_sessions` / `dhi_messages` | A tutoring chat. Citations live on the message as JSON `{ documentId, page, quote? }`. |
| `flashcards` | SM-2 style ease, interval, and due date. `source_page` is the `p. 142` the UI shows. |
| `mastery` | One row per student per concept. `score` is the last review; `decayed_score` is what the UI shows today. |
| `xp_events` | Unique `dedupe_key`. A repeat review in the same window conflicts and awards 0 XP. |
| `energy_events` | One row per material accepted on a calendar day. Caps are 3 / 30 / 100. Studying does not insert a row. |

The first migration must run `CREATE EXTENSION IF NOT EXISTS vector` before the concepts table. Drizzle does not emit that extension. Embedding width is `EMBEDDING_DIMENSIONS` in `src/db/schema/columns.ts`. If the model changes size, change the constant and write a migration that rewrites the column. Do not store a 1536-dim vector from one model and a different width from another in the same column.

## API contract

Success is `{ ok: true, data }`. Failure is `{ ok: false, error: { code, message } }`. Codes include `not_implemented`, `unauthorized`, `not_found`, `invalid_input`, `energy_exceeded`, and `upstream_failed`.

`src/server/dhirise-api.ts` implements `DhiriseApi` by returning `not_implemented`. Future route handlers should call that module rather than querying from a component.

| Method | Path | Contract |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Live. No secrets. |
| `POST` | `/api/v1/courses` | `createCourse` |
| `POST` | `/api/v1/documents` | `createDocument` |
| `GET` | `/api/v1/plans/:id` | `getStudyPlan` |
| `POST` | `/api/v1/dhi/sessions` | `openDhiSession` |
| `POST` | `/api/v1/dhi/sessions/:id/messages` | `sendDhiMessage` |
| `POST` | `/api/v1/flashcards/:id/review` | `reviewFlashcard` |
| `GET` | `/api/v1/mastery` | `getMastery` |
| `GET` | `/api/v1/energy` | `getEnergy` |

Only health is mounted. The other paths 404 until a milestone adds the handlers.

## Wiring a service later

1. Copy the keys you need from `.env.example` into `.env.local`.
2. Install `pg`. Replace `getDb` in `src/db/index.ts` with a `drizzle-orm/node-postgres` pool. The comment in that file is the snippet.
3. Create the database, enable `vector`, then `pnpm exec drizzle-kit generate` and migrate.
4. Point Better Auth at `users` (or split product columns into `profiles` if its CLI wants a pristine user table).
5. Put PDF bytes in R2. Save the object key on `documents.storage_key`.
6. Call OpenRouter from the server only. Never prefix the key with `NEXT_PUBLIC_`.
7. Keep embeddings at 1536 dimensions.
8. Charge Pro (₹499 / month) and Ultra (₹999 / month) through Razorpay. The browser may see the key id only.

Daily energy is a count of `energy_events` for the student's local day, not a counter they can edit. XP inserts use `dedupe_key` so the client cannot farm a review by retrying it.

## Intentional limits of this milestone

- No auth, no uploads, no model calls, no payments.
- No dark theme. The brand is warm paper.
- The sample plan is fixed (Biology, NEET, Class 12, exam in 14 days) so the preview does not depend on the clock.
- ESLint peer warnings from `eslint-config-next` on ESLint 10 come from upstream plugin ranges. They do not fail `pnpm lint`.
