# 0003 — Read scans and handwriting by sending page PDFs to a vision model

- **Status:** accepted
- **Date:** 2026-12-11

## Context

Many students will upload phone photos or scans of handwritten notes saved as
PDF. Those pages have no text layer, so they were rejected ("export a
text-based PDF"). Rendering PDF pages to images on the server needs a native
canvas package, which is heavy and fragile to deploy.

## Decision

- Pages whose extracted text is under 40 characters are treated as images.
- `pdf-lib` (pure JavaScript) copies just those pages into small PDFs, 5 pages
  each, which are sent to a vision-capable chat model as a `file` content part.
  OpenAI and OpenRouter both accept PDF files this way.
- The model only transcribes: Hindi stays in Devanagari, diagrams get a
  one-line description, unreadable words become `[unclear]`.
- The transcription is stored as the page text, so Dhi can cite those pages
  like any typed page.
- At most 40 pages per upload are sent for OCR (cost control).
  `AI_INGEST_MODEL` can switch OCR and course building to a stronger model.

## Alternatives considered

- **Tesseract / a native OCR library:** free per page, but weak on handwriting
  and Hindi, and heavy to deploy.
- **A dedicated OCR service (Google Vision, Azure):** good quality but another
  account, key and bill. Can be added later behind the same `transcribePages`
  function if needed.

## Consequences

- Scanned uploads need an AI key; without one the user sees a clear message.
- Very messy handwriting may need `AI_INGEST_MODEL=gpt-4o`.
