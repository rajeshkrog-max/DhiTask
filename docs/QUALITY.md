# Quality system: how DHIRISE keeps AI output good without checking PDFs by hand

Students will upload thousands of different PDFs. We cannot inspect each one,
and we must never fix problems one PDF at a time. Instead four parts work
together:

```
 every upload                         before every AI change           every day in use
 ─────────────                        ──────────────────────           ────────────────
 1. Quality gate                      2. Test set (pnpm eval)          3. Report button
    rules + AI reviewer                  8 sample PDFs, scored            student flags a question
    keep / fix / drop                    vs a saved baseline              → hidden for them
           │                                     │                                 │
           └──────────────► 4. Quality numbers (GET /api/v1/quality) ◄─────────────┘
                              weekly review → change prompts/rules → re-run pnpm eval
```

**The rule:** a change to prompts, rules or models ships only if `pnpm eval`
shows no regression. Fixes target *patterns* seen in the numbers (e.g.
"duplicate_choices is the top issue"), never one student's PDF.

---

## 1. Quality gate (every upload, automatic)

Code: `src/server/ai/quality-rules.ts` (rules, pure) and
`src/server/ai/quality-gate.ts` (AI reviewer). Runs inside
`src/server/ai/ingest.ts` after the AI course builder.

**Rule checks (no AI):**

| Issue code | What it catches | Action |
| --- | --- | --- |
| `duplicate_choices` | Two options mean the same (same words reordered; equations with the same terms on each side). A reversed reaction is *not* a duplicate. | drop |
| `meta_prompt` | Question about "your notes" instead of the subject | drop |
| `explanation_missing_answer` | Explanation never names the right answer | fixed: "Correct answer: …" added |
| `length_giveaway` | Right option far longer than the others | flagged for the reviewer |
| — | Formulas | formatted with subscripts (CO₂) via `src/lib/chem.ts` |

**AI reviewer:** a second model call acts as a strict examiner. It sees each
question with the page text it cites and returns `keep`, `fix` (with a full
corrected question) or `drop`, plus issue codes: `wrong_answer`,
`multiple_correct`, `not_supported`, `unclear`, `too_easy`, `off_level`,
`bad_mixup_notes`, and the rule codes above. A fix must pass the same
validation as a new question or it is dropped.

**Failure policy:** if the reviewer call fails, questions that passed the
rules are kept and counted as `unreviewed`. The gate never blocks an upload.

## 2. Test set and scoring (before every AI change)

See [eval/README.md](../eval/README.md). In short:

```
pnpm eval                        # run all 8 samples with your AI key (~₹10–20)
EVAL_ONLY=hinglish pnpm eval     # one sample
EVAL_SAVE_BASELINE=1 pnpm eval   # accept this run as the new baseline
```

Each sample scores out of 100 (topic count, required topics, no ads/index as
topics, OCR when needed, questions per topic, gate pass rate, no duplicate
options, answers spread over letters, mix-up notes). The run fails if any
sample drops more than 5 points below `eval/baseline.json`.

## 3. Report button (students, every day)

A "Report" link under every practice question (warm-up, level check, quiz,
mock exam). Reasons: the marked answer is wrong · more than one option is
correct · confusing · not in my notes · something else.

- `POST /api/v1/questions/:id/report` (`src/server/services/reports.ts`).
- The question is hidden for that student everywhere questions are picked
  (`hideReported`). One report per student per question.
- Stored in `question_reports` and counted by reason in the numbers.

## 4. Quality numbers (weekly review)

Every upload stores a build report on `documents.build_report`
(`BuildReport` in `src/server/ai/ingest.ts`): AI or rules, model, pages,
image and garbled pages, OCR pages, topics, questions, gate counts, duration.

```
curl -H "x-quality-token: $QUALITY_DASHBOARD_TOKEN" "https://<host>/api/v1/quality?days=7"
```

Returns counts only (no student data): uploads (AI vs rules, OCR), averages
per upload, gate pass rate and top issues, reports by reason and per 100
questions. The endpoint returns 404 unless `QUALITY_DASHBOARD_TOKEN` is set.

### Weekly review checklist

1. **Rules fallback share** (`uploads.rules / uploads.total`) above 5 %? AI
   calls are failing: check key, credits, model, timeouts.
2. **Gate pass rate** below 80 %? Look at `gate.topIssues`; adjust the
   builder prompt for the top issue, then run `pnpm eval`.
3. **Reports per 100 questions** above 2? Look at `reports.byReason`:
   `wrong_answer`/`two_correct` → reviewer prompt; `not_in_notes` →
   grounding rules; `confusing` → question-writing rules.
4. Add a sample to `eval/fixtures` for any new *kind* of material that
   keeps causing trouble (never a student's private file without consent).

### Reading the targets

| Number | Healthy |
| --- | --- |
| AI-built uploads | ≥ 95 % |
| Gate pass rate (kept + fixed) | ≥ 80 % |
| Reports per 100 questions | ≤ 2 |
| Eval average | trending up, no sample regressing |
