# Roadmap

> **Product direction:** the student journey we build to is in [PRODUCT_FLOW.md](PRODUCT_FLOW.md) (subjects → chapters, 7-day trial, adaptive plan, prepared notes). Where this roadmap and PRODUCT_FLOW disagree, PRODUCT_FLOW wins.

Where DHIRISE stands against its original blueprint (the StudyPDF
reverse-engineering dossier, first draft) and what we build next, in order.
Update this file when a step ships or the order changes; record the reason in
[CHANGELOG.md](CHANGELOG.md).

**Ground rule from the dossier:** replicate the architecture, never the
identity. Our name (DHIRISE), tutor (Dhi), mascot, copy and visuals must be
our own. See "Identity check" below.

---

## Status against the blueprint

| Area | Blueprint | DHIRISE today | Status |
| --- | --- | --- | --- |
| Upload → topics → questions with page citations | Yes | Yes, plus OCR for scans, handwriting and garbled Hindi text layers | ✅ Done |
| Quality control of AI output | Sampled logging | Quality gate on every upload, scored test set (`pnpm eval`), Report button, quality numbers (docs/QUALITY.md) | ✅ Ahead |
| Mistake tagging | Not described | "Common mix-up" per wrong option | ✅ Ahead |
| Placement check seeds mastery | Yes | Yes | ✅ Done |
| Study plan from exam date, weak topics first, steps count only with real answers | Yes | Yes | ✅ Done |
| Mastery with fading evidence | Yes (difficulty-weighted) | Yes, 14-day half-life; **no difficulty weighting** | 🟡 Partial |
| XP with daily caps, anti-farming; energy 3/30/100; league | Yes | Yes (league rivals are seeded, not real users) | 🟡 Partial |
| Dhi refuses out-of-course questions | Yes | Yes | ✅ Done |
| **Several files per course, one concept graph** (same concept across files merged) | Core | One PDF = one course | 🔴 Missing |
| **Spaced review** (+1d, +3d, +7d, +21d) and **Daily review** queue | Yes | No due dates | 🔴 Missing |
| **Plan updates** on new material or moved exam date (draft → review → apply) | Yes | No | 🔴 Missing |
| Semantic search (embeddings) | Pinecone | Schema ready (`concepts.embedding`), not built | 🔴 Missing |
| Per-student memory fed to the tutor | Mastery summaries in prompt | Not yet | 🔴 Missing |
| Explainer videos / animations | Script, scenes, narration (ship last) | Placeholder screen | 🔴 Missing |
| Exports (.ics, PDF, Anki), course sharing, teacher mode | Yes | No | ⚪ Later |
| Billing | Stripe | Razorpay env only, not wired | ⚪ Later |

---

## Build order

Each step ends with checks, docs and a changelog entry. Any step that touches
AI prompts must pass `pnpm eval` with no regression.

### 0. First real quality measurement — *owner: Raj, on his PC*
Run `pnpm eval` with the AI key, share `eval/results/latest.md`, fix the
weakest patterns, then save the baseline (`EVAL_SAVE_BASELINE=1`).

### 1. Several files per course + concept graph
- "Add notes" on a course uploads into that course (no new course).
- New topics from the new file are merged with existing ones when they are
  the same idea (title/summary similarity, then a model yes/no check; never
  merge on similarity alone).
- Each topic keeps every source: file + pages.
- Citations and the source viewer work across files.
- **Done when:** uploading chapter 2 into a chapter 1 course gives one topic
  list, with shared topics merged and both files cited.

### 2. Student memory + spaced review + Daily review (Phase 1b)
- Record per student: mix-ups picked (from `choice_notes`), weak topics,
  explanation style that worked (simpler / example / Hinglish), pace.
- A short learning profile Dhi reads before every reply (learning data only;
  no personal or emotional details; visible to the student and parents).
- Mastery weighted by question difficulty; due dates per topic (+1, +3, +7,
  +21 days); a **Daily review** on Home across all courses.
- **Done when:** a student who keeps picking the same mix-up gets Dhi
  addressing it unprompted, and a topic answered well comes back for review
  on schedule.

### 3. Plan updates
- New material or a moved exam date creates a **draft** plan; the student
  sees what changes and applies or discards it.
- **Done when:** adding a file proposes a draft that shows the new sessions.

### 4. Semantic search (needs Neon/Postgres + pgvector)
- Page-aware chunks with embeddings; Dhi retrieves by meaning across all
  files in the course.
- **Done when:** a question phrased without the notes' words still finds the
  right page.

### 5. Personalised explainer animations
- Short animations for a student's weak topic that address their recorded
  mix-ups (needs step 2). Script → scene check → narration (English/Hinglish)
  → render. Costliest feature; built last.
- Details pending the animation brief (second attachment, to be shared).

### 6. Launch readiness (India)
- Security items from the PR #2 review: login check on file downloads; no
  silent demo login when auth env is missing.
- Exam profiles (marks, negative marking, duration) per CBSE/ICSE/JEE/NEET/UPSC.
- Razorpay with UPI AutoPay; INR pricing.
- DPDP Act: consent, verified parental consent under 18 (legal review).
- Hosting in Mumbai region; offline-friendly PWA for daily plan and flashcards.

---

## Identity check (before public launch)

| Item | Status |
| --- | --- |
| Name, tutor and mascot | Own (DHIRISE, Dhi) ✅ |
| Student app look | Own palette (sun-yellow + indigo), own icons ✅ |
| Landing page | Still uses the blueprint's exact marigold `#FFB514` and golden "aurora" background → **restyle to our own** |
| Plan and tier wording | "Learn with Dhi", Free/Pro/Ultra, energy 3/30/100 mirror the blueprint closely → review wording and numbers |
| Copy and illustrations | Must be our own text; never copy theirs |
