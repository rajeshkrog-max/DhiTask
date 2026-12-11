/**
 * Course map.
 *
 * Responsibility: the overview from the verified workspace — weakest-topic
 * hero, course-wide solid bar, expandable topics, and the exam node.
 * Practice opens a Learn with Dhi session. Check opens the placement probe.
 * Materials are created through the modal, which calls
 * `POST /api/v1/courses/:id/materials`.
 *
 * Input: course id from the route. Output: the map. Data from
 * `GET /api/v1/courses/:id/map`.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api, refreshShell } from "@/components/app/api";
import { DhiMark, Icon, SolidRing } from "@/components/app/marks";

type Topic = {
  id: string;
  title: string;
  summary: string;
  solid: number;
  pageStart: number | null;
  pageEnd: number | null;
  documentTitle: string;
  materials: { id: string; kind: string; title: string }[];
};

type MapData = {
  course: { id: string; title: string; examLabel: string; examTrack: string; classLevel: string | null; solid: number; daysToExam: number };
  solid: number;
  weakest: { id: string; title: string; solid: number } | null;
  topics: Topic[];
  plan: { id: string; percent: number } | null;
};

const TILES = [
  { kind: "quiz", label: "Quiz", icon: "quiz" },
  { kind: "flashcards", label: "Flashcards", icon: "cards" },
  { kind: "guide", label: "Study guide", icon: "guide" },
] as const;

function status(solid: number) {
  if (solid === 0) return "Not started";
  if (solid >= 80) return "Strong";
  return "Getting there";
}

function pages(topic: Topic) {
  if (!topic.pageStart) return null;
  return topic.pageEnd && topic.pageEnd !== topic.pageStart ? `p. ${topic.pageStart}–${topic.pageEnd}` : `p. ${topic.pageStart}`;
}

export function CourseMap({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [data, setData] = useState<MapData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [modal, setModal] = useState<{ topic: Topic; kind: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void api<MapData>(`/api/v1/courses/${courseId}/map`)
      .then((row) => {
        if (!cancelled) setData(row);
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      });
    return () => {
      cancelled = true;
    };
  }, [courseId]);

  async function practice(conceptId: string) {
    const opened = await api<{ sessionId: string }>("/api/v1/dhi/sessions", {
      method: "POST",
      body: JSON.stringify({ conceptId, stage: "cards" }),
    });
    router.push(`/app/courses/${courseId}/session/${opened.sessionId}`);
  }

  async function ask(conceptId: string, prompt: string) {
    const opened = await api<{ sessionId: string }>("/api/v1/dhi/sessions", {
      method: "POST",
      body: JSON.stringify({ conceptId, stage: "chat" }),
    });
    router.push(`/app/courses/${courseId}/session/${opened.sessionId}?q=${encodeURIComponent(prompt)}`);
  }

  if (error) return <p className="p-6 text-sm text-danger">{error}</p>;
  if (!data) return <PageSkeleton />;

  const weakest = data.weakest;
  const ordered = [...data.topics].sort((a, b) => a.solid - b.solid);
  const fresh = data.topics.every((topic) => topic.solid === 0);
  const suggestions = weakest
    ? ["Explain my weakest topic simply", "Give me a real-life example", "Quiz me on what I keep getting wrong", "Hinglish mein samjhao"]
    : ["Summarise this chapter", "Quiz me"];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-2 sm:px-8">
      <header className="rise-in flex flex-wrap items-center gap-4">
        <Link href="/app/courses" className="grid size-11 place-items-center rounded-2xl border border-hairline bg-surface text-fg transition-colors hover:bg-chip" aria-label="Back to courses">
          <Icon name="back" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-mint-soft px-2.5 py-1 text-xs font-black uppercase tracking-wide text-mint-ink">
              {data.course.examTrack}{data.course.classLevel ? ` · ${data.course.classLevel}` : ""}
            </span>
            <span className="text-sm font-bold text-fg-3">{data.course.examLabel}</span>
          </div>
          <h1 className="mt-1.5 text-[24px] font-black leading-tight tracking-tight sm:text-3xl">{data.course.title}</h1>
        </div>
      </header>

      <nav className="mt-6 flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-hairline bg-surface p-1.5" aria-label="Course">
        <span className="shrink-0 rounded-xl bg-fg px-4 py-2 text-sm font-black text-white">Topics</span>
        <Link className="shrink-0 rounded-xl px-4 py-2 text-sm font-extrabold text-fg-3 transition-colors hover:bg-chip hover:text-fg" href={`/app/courses/${courseId}/plan`}>Study plan</Link>
        <Link className="shrink-0 rounded-xl px-4 py-2 text-sm font-extrabold text-fg-3 transition-colors hover:bg-chip hover:text-fg" href={`/app/courses/${courseId}/probe`}>Level check</Link>
        <Link className="shrink-0 rounded-xl px-4 py-2 text-sm font-extrabold text-fg-3 transition-colors hover:bg-chip hover:text-fg" href={`/app/courses/${courseId}/exam`}>Mock exam</Link>
      </nav>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section data-testid="course-hero" className="rise-in flex flex-col gap-5 rounded-[28px] border border-hairline bg-surface p-6 sm:flex-row sm:items-center">
            <SolidRing value={data.solid} size={104} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-extrabold text-fg-3">Course mastery</p>
              <h2 className="mt-1 text-[21px] font-black leading-snug">
                {fresh ? "New course. Let's begin." : data.solid >= 80 ? "You are exam-ready. Keep it fresh." : weakest ? "One weak topic is holding you back." : "Let's start your first topic."}
              </h2>
              {weakest ? (
                <p className="mt-1.5 text-[15px] leading-relaxed text-fg-2">
                  {fresh ? <>Start with <b>{weakest.title}</b>. Dhi will teach it from your own pages.</> : <>Fix <b>{weakest.title}</b> next. Dhi will teach it from your own pages.</>}
                </p>
              ) : null}
              {weakest ? (
                <button type="button" className="press mt-4 inline-flex items-center gap-2 rounded-2xl bg-sun px-6 py-3.5 text-[15px] font-black text-fg shadow-[0_4px_0_var(--color-sun-deep)] transition-transform hover:-translate-y-0.5" onClick={() => void practice(weakest.id)}>
                  <Icon name="play" className="size-4" /> {fresh ? "Start first topic" : "Fix weakest topic"}
                </button>
              ) : null}
              <div data-testid="solid-bar" className="sr-only">{data.solid}% solid</div>
            </div>
          </section>

          <section id="topics" aria-labelledby="topics-title">
            <h2 id="topics-title" className="text-lg font-black">
              Topics <span className="text-sm font-bold text-fg-3">· weakest first</span>
            </h2>
            <ul className="mt-3 space-y-3">
              {ordered.map((topic, index) => {
                const next = weakest?.id === topic.id;
                const where = pages(topic);
                return (
                  <li
                    key={topic.id}
                    data-testid="topic-row"
                    className={`rise-in relative flex flex-wrap items-center gap-4 rounded-3xl bg-surface p-4 sm:p-5 ${next ? "border-2 border-sun" : "border border-hairline"}`}
                    style={{ animationDelay: `${index * 60}ms` }}
                  >
                    <SolidRing value={topic.solid} size={56} />
                    <div className="min-w-0 flex-1 basis-56">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[17px] font-black">{topic.title}</h3>
                        {next ? <span className="rounded-full bg-clay-soft px-2.5 py-0.5 text-[11px] font-black tracking-wide text-clay-ink">STUDY NEXT</span> : null}
                      </div>
                      <p className="mt-0.5 text-sm text-fg-3">
                        {status(topic.solid)}{where ? ` · ${where}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      className={`press h-11 rounded-2xl px-5 text-sm font-black transition-colors ${next ? "bg-fg text-white hover:bg-indigo" : "bg-chip text-fg hover:bg-hairline"}`}
                      onClick={() => void practice(topic.id)}
                    >
                      {topic.solid === 0 ? "Learn" : topic.solid >= 80 ? "Review" : "Practice"}
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        aria-label={`More for ${topic.title}`}
                        aria-expanded={menuFor === topic.id}
                        className="grid size-11 place-items-center rounded-2xl border border-hairline text-fg-3 transition-colors hover:bg-chip hover:text-fg"
                        onClick={() => setMenuFor(menuFor === topic.id ? null : topic.id)}
                      >
                        <Icon name="more" />
                      </button>
                      {menuFor === topic.id ? (
                        <>
                          <button type="button" aria-label="Close menu" className="fixed inset-0 z-30 cursor-default" onClick={() => setMenuFor(null)} />
                          <div role="menu" className="rise-in absolute right-0 top-12 z-40 w-56 overflow-hidden rounded-2xl border border-hairline bg-surface p-1.5 shadow-[0_16px_40px_rgba(30,31,51,0.14)]">
                            <button type="button" role="menuitem" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-extrabold hover:bg-chip" onClick={() => void ask(topic.id, `Explain ${topic.title} simply`)}>
                              <DhiMark className="size-5" /> Ask Dhi
                            </button>
                            {TILES.map((tile) => {
                              const existing = topic.materials.find((item) => item.kind === tile.kind);
                              return existing ? (
                                <Link key={tile.kind} role="menuitem" href={`/app/artifacts/${existing.id}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-extrabold hover:bg-chip">
                                  <Icon name={tile.icon} className="size-5 text-fg-3" /> {tile.label}
                                </Link>
                              ) : (
                                <button key={tile.kind} type="button" role="menuitem" className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-extrabold hover:bg-chip" onClick={() => { setMenuFor(null); setModal({ topic, kind: tile.kind }); }}>
                                  <Icon name={tile.icon} className="size-5 text-fg-3" /> New {tile.label.toLowerCase()}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="flex flex-wrap items-center gap-4 rounded-3xl bg-indigo-soft p-5">
            <div className="min-w-0 flex-1 basis-60">
              <h2 className="text-[17px] font-black">Ready to test yourself?</h2>
              <p className="mt-0.5 text-sm text-fg-2">A mock exam across {data.topics.length === 1 ? "this topic" : `all ${data.topics.length} topics`}, graded instantly.</p>
            </div>
            <Link href={`/app/courses/${courseId}/exam`} className="press inline-flex h-11 items-center rounded-2xl bg-indigo px-5 text-sm font-black text-white transition-colors hover:bg-indigo-deep">Start mock exam</Link>
          </section>
        </div>

        <aside className="min-w-0 space-y-3 rounded-[28px] border border-hairline bg-surface p-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-3">
            <DhiMark className="size-11" />
            <div>
              <p className="text-[17px] font-black">Ask Dhi</p>
              <p className="text-[13px] font-bold text-fg-3">Answers only from your pages</p>
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-1">
            {suggestions.map((text) => (
              <button
                key={text}
                type="button"
                className="press rounded-2xl bg-chip px-4 py-3 text-left text-sm font-extrabold text-fg transition-colors hover:bg-sun-soft"
                onClick={() => void ask(weakest?.id ?? data.topics[0]!.id, text)}
              >
                {text}
              </button>
            ))}
          </div>
          <Link href={`/app/courses/${courseId}/plan`} className="flex items-center justify-between rounded-2xl px-1 pt-2 text-sm font-black text-indigo">
            Open study plan{data.plan ? ` · ${data.plan.percent}% done` : ""} <Icon name="arrow" className="size-4" />
          </Link>
        </aside>
      </div>

      {modal ? (
        <MaterialModal
          topic={modal.topic}
          kind={modal.kind}
          busy={busy}
          onClose={() => setModal(null)}
          onCreate={async (input) => {
            setBusy(true);
            try {
              const created = await api<{ id: string; energyRemaining: number }>(`/api/v1/courses/${courseId}/materials`, {
                method: "POST",
                body: JSON.stringify({ conceptId: modal.topic.id, kind: modal.kind, ...input }),
              });
              announce("Material ready");
              refreshShell();
              router.push(`/app/artifacts/${created.id}`);
            } catch (reason) {
              announce(reason instanceof Error ? reason.message : "Could not create that material");
              setBusy(false);
            }
          }}
        />
      ) : null}
    </div>
  );
}

function MaterialModal({
  topic,
  kind,
  busy,
  onClose,
  onCreate,
}: {
  topic: Topic;
  kind: string;
  busy: boolean;
  onClose: () => void;
  onCreate: (input: { difficulty: string; count: number; note: string; proModel: boolean }) => void;
}) {
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(6);
  const [note, setNote] = useState("");
  const [proModel, setProModel] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-fg/30 p-3 backdrop-blur-sm sm:items-center">
      <form
        className="rise-in w-full max-w-md rounded-[28px] bg-surface p-6 shadow-2xl"
        onSubmit={(event) => {
          event.preventDefault();
          onCreate({ difficulty, count, note, proModel });
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">New {kind === "guide" ? "study guide" : kind}</h2>
            <p className="text-sm text-fg-3">{topic.title}</p>
          </div>
          <button type="button" className="grid size-10 place-items-center rounded-xl text-fg-3 hover:bg-chip" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        <label className="mt-4 block text-xs font-bold text-fg-3">Difficulty
          <select className="mt-1 w-full rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-sm font-semibold text-fg outline-none focus:border-indigo" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="mt-3 block text-xs font-bold text-fg-3">Count
          <input className="mt-1 w-full rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-sm font-semibold text-fg outline-none focus:border-indigo" type="number" min={3} max={20} value={count} onChange={(event) => setCount(Number(event.target.value))} />
        </label>
        <label className="mt-3 block text-xs font-bold text-fg-3">Note for Dhi
          <textarea className="mt-1 w-full rounded-xl border border-hairline bg-canvas px-3 py-2.5 text-sm font-semibold text-fg outline-none focus:border-indigo" rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional focus for this set" />
        </label>
        <label className="mt-3 flex items-center justify-between text-sm font-bold">
          Pro model
          <input type="checkbox" checked={proModel} onChange={(event) => setProModel(event.target.checked)} />
        </label>
        <button type="button" disabled={busy} className="press mt-6 h-12 w-full rounded-2xl bg-sun text-[15px] font-black text-fg shadow-[0_4px_0_var(--color-sun-deep)] disabled:opacity-60" onClick={() => onCreate({ difficulty, count, note, proModel })}>
          {busy ? "Creating…" : "Create · uses 1 energy"}
        </button>
      </form>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse space-y-5 px-4 pt-4 sm:px-8" aria-busy="true" aria-label="Loading">
      <div className="h-10 w-2/3 rounded-2xl bg-chip" />
      <div className="h-36 rounded-[28px] bg-chip" />
      <div className="h-24 rounded-3xl bg-chip" />
      <div className="h-24 rounded-3xl bg-chip" />
    </div>
  );
}
