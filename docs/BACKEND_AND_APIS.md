# Backend and APIs

Routes live in `src/app/api/v1`. They call `src/server/services`. Every JSON route returns:

```json
{ "ok": true, "data": {} }
{ "ok": false, "error": { "code": "invalid_input", "message": "..." } }
```

Codes: `unauthorized` 401, `not_found` 404, `invalid_input` 400, `energy_exceeded` 429, `upstream_failed` 502, `not_implemented` 501. With no auth env, every `/api/v1` call is Rajesh. `POST /api/v1/dhi/chat` is `text/event-stream`, not the envelope, except on failure.

## Contract

| Method | Path | Body | Data |
| --- | --- | --- | --- |
| GET | `/api/v1/health` | — | `{ service, database: "json"\|"postgres", auth: "demo"\|"better-auth" }` |
| GET | `/api/v1/me` | — | user (incl. `callName`, `studentCode`), `onboarded`, energy, proAnswers, xp, level, streak |
| GET | `/api/v1/me/profile` | — | the welcome-chat profile or `null` |
| PUT | `/api/v1/me/profile` | profile fields (see `src/lib/student-options.ts`), `language?`, `finished?` | the saved profile with `studentCode` (`finished: true` ends the welcome chat; `false` reopens it) |
| GET | `/api/v1/me/usage` | — | today's energy and smart answers, xp, level, streak, courses, questionsAnswered, correctRate, 7-day `week` |
| GET | `/api/v1/courses` | — | course cards (`solid`, `topicCount`, `examLabel`) |
| GET | `/api/v1/courses/:id/map` | — | hero topic, topics, materials, plan summary |
| POST | `/api/v1/documents/upload` | multipart `file`, `examTrack`, `examDate`, optional `title` | `{ courseId, documentId, conceptCount, pageCount, builtWith: "ai"\|"rules", ocrPages }` |
| POST | `/api/v1/questions/:id/report` | `{ reason: "wrong_answer"\|"two_correct"\|"confusing"\|"not_in_notes"\|"other", note? }` | `{ hidden: true }` (hidden for this student) |
| GET | `/api/v1/quality?days=30` | header `x-quality-token` | aggregated quality numbers; 404 unless `QUALITY_DASHBOARD_TOKEN` is set (docs/QUALITY.md) |
| POST | `/api/v1/courses/:id/placement/start` | — | `{ attemptId, question, finished }` |
| POST | `/api/v1/courses/:id/placement/answer` | `{ attemptId, questionId, choice: 0–3 \| "unknown" }` | next question or `{ result }` |
| POST | `/api/v1/dhi/course-plan/build` | `{ courseId, goal, examDate, dailyMinutes, activeWeekdays }` | `{ planId, sessionCount, energyRemaining }` |
| GET | `/api/v1/courses/:id/plan` | — | plan plus sessions (`locked`) |
| POST | `/api/v1/tasks/:id/open` | — | `{ href }` |
| POST | `/api/v1/dhi/artifacts/:id/plan-session-done` | — | percent, xp, levelUp, nextSessionId. `id` is a task id or a session id |
| POST | `/api/v1/dhi/sessions` | `{ conceptId, language?, taskId?, stage?: "cards"\|"chat" }` | `{ sessionId, courseId }` |
| GET | `/api/v1/dhi/sessions/:id` | — | stage, cards, warmup, messages, proAnswers |
| POST | `/api/v1/dhi/sessions/:id/stage` | `{ stage: "warmup"\|"chat" }` | `{ stage }` |
| POST | `/api/v1/dhi/sessions/:id/warmup` | `{ questionId, choice }` | feedback, xp, next |
| POST | `/api/v1/dhi/chat` | `{ sessionId, body, language?, warmup? }` | SSE |
| POST | `/api/v1/courses/:id/materials` | `{ conceptId?, kind, difficulty, count, note, proModel }` | `{ id, energyRemaining }` |
| GET | `/api/v1/artifacts/:id` | — | cards or questions or guide |
| POST | `/api/v1/artifacts/:id/review` | `{ cardId, grade: "right"\|"wrong" }` | mastery + xp |
| POST | `/api/v1/artifacts/:id/quiz` | `{ questionId, choice }` | `{ correct, explanation, mixUp, page }` |
| GET | `/api/v1/leaderboard` | — | Bronze rows, live XP on the signed-in row |
| GET/POST | `/api/v1/videos` | — | monthly preview; POST spends one grant |
| GET | `/api/v1/documents/:id/pages/:page` | — | `{ title, page, pageCount, text }` |
| GET | `/api/v1/documents/:id/file` | — | PDF bytes |

`examTrack`: `cbse | icse | neet | jee | upsc | university`. `goal`: `short_quiz | test | final_exam | just_learning`. `source`: `placement | warmup | flashcard | quiz`. `outcome`: `correct | incorrect | unknown`. Weekdays are `0` Sunday … `6` Saturday.

## Mastery

There is no public route that records a grade. Every answer is graded on the server (placement, warm-up, exam, quiz, flashcard routes) and then written as a concept event, so the browser cannot report its own result.

Score is 0–1. `% solid` is `round(score * 100)`. Course solid is the unweighted mean of topic scores.

```
target = 1 | 0 | 0.15
decayed = score * 0.5 ^ (elapsedDays / 14)
next = clamp(decayed + rate * (target - decayed))
```

Rates: placement 0.45, quiz 0.32, warm-up 0.28, flashcard 0.22. Decay runs before an update and again when the map is read. Half-life is 14 days.

XP bases: placement 12/2/2, quiz 10/2/2, warm-up 8/1/1, flashcard 6/1/1 (correct / incorrect / unknown). Then, in order: duplicate `dedupeKey` → 0; same item within 10 minutes → 0 (mastery still updates); concept cap 40/day; user cap 120/day. Plan built is 15. Session done is 25. Level 1 is free; the next level costs `80 + (level - 1) * 20`.

## Placement

Beta(1, 1) per topic. Correct +1 α, incorrect +1 β, unknown +0.15 α and +0.85 β. Never stop before 3. Always stop at 5. Between those, stop when every topic has been seen and variance `ab / ((a+b)^2 (a+b+1))` is under 0.03. Next topic is the least observed; ties stay weakest-first. The correct choice is not sent before the answer.

## Study plan

`buildSchedule` (`src/server/planner/schedule.ts`):

- Window starts at `max(today, exam − 60 days)`. Study days are `[start, exam)` on the chosen weekdays.
- Exam day is pinned to `examDate` even if that weekday is off.
- Practice exam (test and final exam only) is reserved on the last study day, capped at the daily minutes. If that reservation would drop the weakest learn, the practice exam is dropped.
- Learning blocks pack forward, weakest first. Durations: learn 25, flashcards 15, quiz 20, practice 40, each capped at the daily budget.
- If they do not fit: drop flashcards of the strongest, then quizzes, then extra learns. Keep the weakest learn.
- Goals: short quiz = learn + quiz; test and final = learn + flashcards + quiz + practice; just learning = learn + flashcards. Every goal ends with exam day.
- Unlock is sequential by `sortOrder`. Exam day does not block.

Build and material generation cost ⚡1. Upload, study, chat, and card flips do not. Free / Pro / Ultra: energy 3 / 30 / 100 per day, Pro answers 5 / 80 / 200 per day, videos 1 / 8 / 30 per month. Over the Pro-answer cap, Dhi returns a short refusal and does not mark the message as Pro.

## Dhi

With `OPENROUTER_API_KEY` or `OPENAI_API_KEY`, chat and an optional concept retitle use the model. On failure, or with no key, `composeSocraticReply` copies sentences from the extracted pages, wraps known terms in `[[term]]`, and attaches `{ documentId, page, quote, label }`. The route still streams that text. Hinglish is a light rewrite of the same answer. Summaries stay on the PDF text even when titles are refined.
