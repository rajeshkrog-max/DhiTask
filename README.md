# DHIRISE

AI study platform for Indian students. The tutor is **Dhi**.

Milestone 1 is the marketing site plus the project skeleton the rest of the product will plug into. It runs with no database and no API keys.

## Run locally

Node.js 20 or newer.

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

npm works the same way:

```bash
npm install
npm run dev
```

Do not create a `.env` file for this. Copy `.env.example` only when you wire Postgres, storage, the model, auth, or payments.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit tests (no network, no key) |
| `pnpm eval` | Score the AI pipeline on the sample PDFs (needs an AI key; see eval/README.md) |
| `pnpm exec drizzle-kit push` | Apply schema changes to Postgres after pulling |
| `pnpm exec drizzle-kit generate` | Later. Writes SQL from `src/db/schema`. Not required to preview the site. |

## What you can click

The page is a working preview, not a login wall.

- **Build Your Study Plan** opens the Glycolysis concept on the sample card.
- **Show 2 finished days** expands the completed sessions.
- Each node on the path opens a concept preview. Citations look like `NCERT · p. 142`.
- Feature tabs switch between the schedule, a Dhi chat (English / Hinglish), a flip card, and mastery.
- Pricing and the FAQ are real controls. They do not call a server.

`GET /api/v1/health` returns `{ ok: true, data: { database: "not_connected" } }`.

## Where things live

```
src/app/                  routes, the landing page, health check
src/components/landing/   marketing sections
src/components/ui/        button, container, section heading
src/db/schema/            Drizzle tables (not connected)
src/db/index.ts           getDb() — throws until Postgres is wired
src/server/               env reader and the API stub
src/types/api.ts          request and response contract
src/lib/landing-content.ts  marketing copy
docs/ARCHITECTURE.md      how the pieces fit
docs/AI_ARCHITECTURE.md   OCR, AI course builder, mistake tagging, roadmap
docs/QUALITY.md           quality gate, test set, Report button, quality numbers
docs/ROADMAP.md           status vs the blueprint and the build order
eval/                     sample PDFs + `pnpm eval` scoring
docs/CHANGELOG.md         what changed and why
docs/decisions/           one record per design decision
```

UI under `src/components` cannot import `@/db` or `@/server`. ESLint rejects it.

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) before adding a table or a route.
