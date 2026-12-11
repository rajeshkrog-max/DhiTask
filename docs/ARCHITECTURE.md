# Architecture

DHIRISE is a Next.js App Router app. The tutor is **Dhi**. The workspace runs with zero keys: a JSON file is the database and the local disk holds PDFs. Postgres, R2, Better Auth, and a model key replace those adapters when their env vars are set. The TypeScript interfaces do not change.

## Layers

```
Browser
  src/app/(marketing)          landing page (warm paper)
  src/app/(workspace)          /login and /app (light student shell, see decisions/0001)
  src/components/              UI only. Calls /api/v1. Never imports db, server, or storage.
        │  fetch /api/v1
        ▼
src/app/api/v1                 Zod-validated routes. Each handler awaits connection() so cacheComponents does not prerender the JSON store.
        │
        ▼
src/server                     services: PDF, planner, mastery, Dhi, quotas, auth
        │   └── src/server/ai     OCR + AI course builder (see AI_ARCHITECTURE.md)
        │
        ├── src/db             DhiriseRepository
        │     ├── json-repository.ts      default (data/dhirise.json)
        │     └── drizzle-repository.ts   when DATABASE_URL is set
        └── src/storage        StorageAdapter
              ├── local-fs.ts             default (data/blobs)
              └── r2.ts                   when all R2_* vars are set
```

ESLint blocks `@/db`, `@/server`, and `@/storage` from `src/components` and from route-group pages.

## Request path

1. `requireUser` (`src/server/auth/session.ts`). No Better Auth env → Rajesh (`usr_rajesh_demo`). With Better Auth and no cookie → 401.
2. The route parses the body with Zod and calls one service.
3. The service uses `getRepository()` and `getStorage()`. It does not know which adapter it got.
4. The response envelope is `{ ok: true, data }` or `{ ok: false, error: { code, message } }`.

`GET /api/v1/dhi/chat` is the exception: `POST /api/v1/dhi/chat` streams Server-Sent Events (`{ delta }` frames, then `{ done: true, message }`).

## Boot

`prepareWorkspace` runs on the first authenticated read. It writes the demo PDF if it is missing and builds the seeded Biology plan with the same scheduler the wizard uses, without charging energy. A process-local chain stops two parallel requests from inserting two plans.

## Time

Calendar dates are `YYYY-MM-DD` in Asia/Kolkata. Instants are ISO-8601. Energy, Pro answers, the streak, and the Monday league reset all use Kolkata.

## Where to read next

- [AI_ARCHITECTURE.md](AI_ARCHITECTURE.md): ingestion (OCR, AI course builder), mistake tagging, the learning roadmap.
- [ROADMAP.md](ROADMAP.md): status against the blueprint and what we build next.
- [CHANGELOG.md](CHANGELOG.md): what changed and why.
- [decisions/](decisions/): one short record per design choice.

## What stays out of the client

Mastery math, the scheduler, placement stop rules, and XP caps live in `src/server` as pure functions (no `server-only`) so Vitest can import them. Repositories and services are `server-only`.
