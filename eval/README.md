# Ingestion test set

A fixed set of sample PDFs that covers what students really upload. Every
change to the AI pipeline (prompts, rules, models) is checked against all of
them, so we improve the system for every kind of material instead of patching
one PDF at a time. Background: [docs/QUALITY.md](../docs/QUALITY.md).

## Samples (`eval/fixtures/`)

| File | What it tests |
| --- | --- |
| `bio-photosynthesis-notes.pdf` | Typed short notes with a table and equations (NEET) |
| `physics-laws-of-motion.pdf` | Textbook chapter with numbered sections and formulas (JEE) |
| `chem-chemical-reactions.pdf` | Formula-heavy board chapter (CBSE) |
| `history-revolt-1857-long.pdf` | Multi-section prose, many topics to group (UPSC) |
| `hinglish-cell-notes.pdf` | Hindi + English; its text layer extracts garbled, so pages must be re-read by OCR |
| `qbank-human-digestion.pdf` | Question bank with an answer key (NEET) |
| `handwritten-respiration-scan.pdf` | Handwriting, image-only pages (OCR) |
| `coaching-module-with-ads.pdf` | Ad cover, index page and ads that must not become topics (JEE) |

Expectations per sample live in `fixtures/manifest.json`: topic-count range,
topics that must appear (any of several words), words no topic may contain,
and whether OCR is required. They describe the *material*, never one model's
exact output. All sample text is original, written for this test set;
`fixtures/make_fixtures.py` regenerates the PDFs (not needed normally).

## Run it

Needs `OPENAI_API_KEY` (or `OPENROUTER_API_KEY`) in `.env.local`. A full run
costs roughly ₹10–20 with gpt-4o-mini and takes a few minutes.

```
pnpm eval                        # all samples
EVAL_ONLY=physics pnpm eval      # samples whose name contains "physics"
EVAL_SAVE_BASELINE=1 pnpm eval   # save this run as the baseline
```

On Windows Command Prompt set the variable first, e.g.
`set EVAL_ONLY=physics && pnpm eval`.

Output: `eval/results/latest.md` (table) and `latest.json` (detail). Results
are not committed; `eval/baseline.json` is.

## Scoring (out of 100 per sample, `eval/score.ts`)

| Points | Check |
| --- | --- |
| 15 | Topic count inside the expected range |
| 25 | Required topics present |
| 10 | No forbidden topic (ads, index) |
| 10 | OCR used when the sample needs it |
| 10 | ≥ 3 questions per topic on average |
| 15 | Quality-gate pass rate |
| 10 | No duplicate options, answer named in explanation, answers spread over letters |
| 5 | Wrong options carry a mix-up note |

## Workflow for any AI change

1. Run `pnpm eval` on `main` first if there is no baseline yet, then
   `EVAL_SAVE_BASELINE=1 pnpm eval` to save it.
2. Make the change on a branch.
3. Run `pnpm eval`. It fails if any sample drops more than 5 points.
4. Paste `eval/results/latest.md` into the pull request.
5. If the change is an improvement, save the new baseline in the same PR.
