# 0004 — A quality system instead of fixing PDFs one by one

- **Status:** accepted
- **Date:** 2026-12-11

## Context

The first real uploads showed problems (one giant topic; two options that
were the same equation reordered; an explanation that never named the right
answer). Fixing each one after looking at a specific PDF does not scale to
thousands of students and invites regressions: a prompt tweak for one PDF
can break another.

## Decision

Four parts, documented in [QUALITY.md](../QUALITY.md):

1. **Quality gate on every upload:** deterministic rules plus an AI
   reviewer that keeps, fixes or drops each question against its source page.
2. **A fixed test set** (`eval/`, `pnpm eval`) of 8 kinds of material with
   expectations and a 0–100 score; AI changes must not regress it.
3. **A Report button** so students flag bad questions; the question is
   hidden for them and the report is counted by reason.
4. **Quality numbers** per upload (`documents.build_report`) and an
   aggregated, token-protected endpoint for a weekly review.

Also: pages whose text layer is garbled (common with Hindi PDFs) are
detected (`src/server/pdf/text-quality.ts`) and read by OCR like scans.

## Alternatives considered

- **Manual review of uploads:** does not scale; exposes students' files.
- **Only better prompts:** helps, but without measurement we cannot tell if
  a change helps overall or just moves problems around.
- **Fine-tuning a model:** expensive, slow to iterate, and still needs the
  same measurement; can come later on top of this.

## Consequences

- Each upload makes one extra AI call per ~12 questions (the reviewer):
  roughly +30–50 % ingest cost, still a few rupees per PDF.
- Changing prompts now needs `pnpm eval` (a few minutes, ~₹10–20).
- `question_reports` table and `documents.build_report` column added
  (`pnpm exec drizzle-kit push` on Postgres).
