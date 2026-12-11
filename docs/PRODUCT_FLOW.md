# DHIRISE product flow

The student journey we build to. Every screen and feature should fit here; if
it doesn't, it waits. Owner: Raj. Status: phases A–E built 2026-12-11 (see CHANGELOG); F (illustrations, videos) next.

## What we sell

Students are already overwhelmed. DHIRISE wins by being the **calm, organised
place** where their study gets managed for them:

1. **Organised.** Every file sits in its subject and chapter. Maths never mixes with English.
2. **A plan that fits the real student**, worked out from how they actually study, not from what they claim.
3. **Hard topics taught beautifully**, one micro-topic at a time.
4. **Question sets made for them**, aimed at their weak spots and the days left.
5. **Their own notes at the end.** Raw notes go in; a clean chapter PDF written around their understanding comes out.

Fun and organised sells. Chaos doesn't, however clever the AI is.

## Design rules (non-negotiable)

- **Clutter is the enemy.** One clear next step per screen. Nothing on screen
  that the student did not create or ask for (no sample courses, no empty
  stats, no "weakest topic" before any study).
- **Calm, quiet, beautiful.** Soft UI (decision 0006), short motion, warm
  celebrations only at real milestones.
- **Dhi talks; forms don't.** Setup happens as a conversation with tap-to-pick answers.
- **Never test before teaching material exists.** No level check, quiz or
  warm-up until the student has uploaded notes for that chapter.
- **"Talk to Dhi" opens a conversation**, never a quiz.
- Words: **Subjects** and **Chapters**, never "courses".

## Structure

```
Student
└── Subject (Physics, Maths, English…)          colour-coded
    └── Chapter (Laws of Motion…)                 has a status and a milestone
        ├── Files (NCERT PDF, coaching module, handwritten scans…)  1..many
        └── Micro-topics (found by Dhi from the files)
            └── learn → recap → flashcards → test
```

- Uploading always lands in **one subject and one chapter**. Dhi suggests both
  from the content; the student confirms with one tap or picks another.
- A chapter can exist before it has files (typed in during planning). Its
  files are uploaded on the day it is due.

## The journey

### 0. Welcome chat (built)
Dhi gets to know the student: name, class, board, goals, hard subjects,
struggles, day, exam feelings, study time, language. Ends with the student ID.

### 1. Empty, calm home
Before anything is uploaded, home shows a greeting and only:
**Start my 7-day plan** (main), **My subjects** and **Talk to Dhi**.

### 2. The 7-day trial: one subject
A new student won't upload piles of PDFs. First they see how it works.
- Dhi: "Let's start small. Pick one subject for this week." Usually the
  weakest one from the welcome chat, offered first.
- Which chapter(s)? The student uploads notes for chapter 1 (or picks a sample).
- Their day: school, lunch, tuition, sleep, free time. Dhi suggests **when**
  to study and the student picks a daily slot.
- Dhi builds a **7-day calendar** for that subject: small daily sessions, a
  check on day 4, a mini test on day 7.
- Each day: micro-topic → learn (with an illustration) → recap → flashcards → short test.

### 3. What Dhi learns in those 7 days
Measured, not asked:

| Signal | From |
| --- | --- |
| Pace: real minutes per micro-topic | session times |
| Grasp: first-try accuracy, retries, common mix-ups | tests, flashcards, chat |
| Focus: sessions finished vs abandoned, drop-off minute | session events |
| Consistency: days studied, streak breaks | streak |
| Best time of day | when sessions actually happen and go well |
| What helps: examples, memory hooks, worked steps | which explanations led to right answers |

This is why "I have 5 hours" doesn't get a 5-hour plan on day 1. The plan
grows to what the student can really sustain.

### 4. Week-1 report and full plan
- A short, kind report: what went well, where they struggled, a realistic daily amount.
- "Ready to plan everything?" Dhi asks: plan for **a day** or **an exam**? If
  an exam, the date goes on a calendar, and Dhi highlights the days left.
- Add subjects and chapters. Weak subjects get more time.
- Dhi splits the days using the **measured** capacity. If the student asks for
  more than that, Dhi says so gently and offers a ramp-up.
- The student can **give a chapter more or less time** and Dhi rebalances the
  rest. They set **milestones** (e.g. "Physics ch. 1–3 by 20 Dec").
- Result: a **roadmap calendar**, colour-coded by subject.

### 5. A chapter's day
Upload (if not yet) → Dhi reads → **chapter page**:
- micro-topics in order;
- strong and weak points, shown only after the first check on *these* notes;
- each micro-topic: learn with illustration → recap → flashcards → test.

### 6. Chapter complete
Milestone and streak celebration → the chapter moves to **Prepared chapters**.

### 7. Prepared chapters
One clean personal notes PDF per chapter, built from their files and their
progress: key ideas in their words, the mix-ups they made and the fix,
memory hooks that worked, a one-page revision sheet, and a practice set.
Readable in the app and downloadable.

## The plan keeps adapting
- **Missed day:** sessions roll forward and the plan rebalances. The student is never told they "failed".
- **Weak result:** extra recap and a new question set before moving on.
- **Strong result:** skip ahead, less revision.
- **Exam getting close:** shift from learning to revision and mock tests.
- Question sets always come from the student's own notes, aimed at their weak
  micro-topics, sized to the days left.

## What exists today vs what changes

| Exists (reuse) | Changes / new |
| --- | --- |
| PDF reading incl. handwriting, AI topic + question builder, quality gate | "Course" becomes a **chapter** inside a **subject**; several files per chapter |
| Mastery, streak, XP, flashcards, Dhi chat with citations | Learning signals (pace, focus, best time) recorded per session |
| Day-level scheduler for one PDF | Time-slot planner across subjects, from the routine and measured capacity; rebalance |
| Welcome chat, profile, soft UI | Empty home, 7-day trial flow, calendar, chapter page, milestones, prepared notes PDF |

## Build phases
- **A. Stop the chaos.** No sample data for new students; Subjects/Chapters
  wording; empty home; Talk to Dhi = chat; no tests before notes; proper
  name capitals; no duplicate uploads.
- **B. 7-day trial.** Subject and chapter structure, upload into a chapter,
  the routine and slot conversation, 7-day calendar, session signal recording.
  (Mockup first, then build.)
- **C. Chapter page.** Micro-topics, strong and weak points, learn → recap →
  flashcards → test, milestone celebration.
- **D. Week-1 report and full planner.** Exam calendar, multiple subjects,
  capacity-based split, adjust and rebalance, milestones.
- **E. Prepared chapters.** Personal notes PDF and reader.
- **F. Illustrations, then 2-minute videos** (docs/ROADMAP.md step 5).

## Open decisions
Decided by Raj:
1. Day-level: the calendar shows subjects and chapters, never clock times.
2. Notes are read in the app; PDF download is paid (Pro or one-time unlock).
3. The trial can start on a ready sample chapter (Physics, Chemistry, Biology).
