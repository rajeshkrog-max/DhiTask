# 0002 — AI builds the course; rules are the fallback

- **Status:** accepted
- **Date:** 2026-12-11

## Context

Courses were built from PDF headings by rules. That split one idea into many
topics and produced questions students found confusing. Uploads will range
from 2-page notes to 150-page coaching modules and question banks, in English,
Hindi or a mix.

## Decision

- When an AI key is set, a model builds the course: topics grouped by meaning,
  summaries, key terms, misconceptions, and exam-style questions per topic
  (style depends on the exam track), each with an explanation, a source page
  and a note for every wrong choice.
- Long material is processed in batches (≤16k characters, ≤14 pages, three in
  parallel) and topics are merged across batches by normalised title.
- The model's output is untrusted. `course-schema.ts` validates every field
  and drops what fails; it never guesses a fix.
- The rule-based builder stays as the fallback (no key, or every AI call
  failed) and tops up topics with fewer than 2 valid questions.
- MCQ answers are re-placed with a stable hash, because models favour one
  letter.

## Alternatives considered

- **Keep rules, add AI only for titles** (the previous behaviour): cheap but
  the quality problem remains.
- **One call with the whole PDF:** simpler, but large PDFs exceed context and
  a single failure loses everything. Batches fail independently.
- **Structured outputs / JSON schema mode:** stricter, but not available on
  every OpenRouter model. JSON mode plus our own validation works everywhere.

## Consequences

- Upload takes longer (seconds for notes, 1–2 minutes for a book) and costs a
  few rupees with `gpt-4o-mini`. The route allows 300 s.
- Questions now carry `choice_notes` and topics `misconceptions`, which are
  the base for per-student mistake tracking (see AI_ARCHITECTURE.md).
- Later: move very long uploads to a background job with progress.
