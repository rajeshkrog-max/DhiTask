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
import { DhiMark, SolidRing } from "@/components/app/marks";

type Topic = {
  id: string;
  title: string;
  summary: string;
  solid: number;
  documentTitle: string;
  materials: { id: string; kind: string; title: string }[];
};

type MapData = {
  course: { id: string; title: string; examLabel: string; solid: number };
  solid: number;
  weakest: { id: string; title: string; solid: number } | null;
  topics: Topic[];
  plan: { id: string; percent: number } | null;
};

const TILES = [
  { kind: "quiz", label: "Quiz" },
  { kind: "flashcards", label: "Flashcards" },
  { kind: "guide", label: "Study guide" },
  { kind: "video", label: "Video" },
] as const;

export function CourseMap({ courseId }: { courseId: string }) {
  const router = useRouter();
  const [data, setData] = useState<MapData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState(true);
  const [modal, setModal] = useState<{ topic: Topic; kind: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void api<MapData>(`/api/v1/courses/${courseId}/map`)
      .then((row) => {
        if (!cancelled) {
          setData(row);
          setOpenId(row.weakest?.id ?? row.topics[0]?.id ?? null);
        }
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

  if (error) return <p className="p-6 text-sm text-red-300">{error}</p>;
  if (!data) return <p className="p-6 text-sm text-white/50">Opening your course…</p>;

  const weakest = data.weakest;

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-6">
      <div className="flex items-center gap-2">
        <Link href="/app/courses" className="grid size-8 place-items-center rounded-full text-white/70 hover:bg-white/10" aria-label="Back to courses">
          ←
        </Link>
        <h1 className="truncate text-lg font-extrabold">My course</h1>
        <Link href="/app/upload" className="ml-auto shrink-0 text-xs font-bold text-[#f0a020]">Upload PDF</Link>
      </div>
      <nav className="mt-3 flex gap-4 overflow-x-auto border-b border-white/10 text-sm font-bold text-white/55" aria-label="Course">
        <span className="shrink-0 border-b-2 border-white pb-2 text-white">Overview</span>
        <Link className="shrink-0 pb-2 hover:text-white" href={`/app/courses/${courseId}/plan`}>Study plan</Link>
        <a className="shrink-0 pb-2 hover:text-white" href="#topics">Materials</a>
        <Link className="shrink-0 pb-2 hover:text-white" href={`/app/courses/${courseId}/exam`}>Practice exams</Link>
        <Link className="shrink-0 pb-2 hover:text-white" href={`/app/courses/${courseId}/probe`}>More</Link>
      </nav>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <section data-testid="course-hero" className="rounded-3xl border border-white/10 bg-[#1c1c1c] p-4 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <SolidRing value={weakest?.solid ?? 0} size={84} />
              <div className="min-w-0 flex-1">
                <h2 className="font-serif text-2xl leading-tight tracking-tight sm:text-[1.7rem]">{weakest?.title ?? data.course.title}</h2>
                <p className="mt-1 text-sm text-white/60">This is where you are least sure. Practise it until it sticks.</p>
                {weakest ? (
                  <button type="button" className="mt-4 inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-extrabold text-black" onClick={() => void practice(weakest.id)}>
                    <span aria-hidden>▷</span> Practice
                  </button>
                ) : null}
              </div>
              <DhiMark className="hidden size-24 sm:block" />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold text-white/70">{data.solid}% solid</span>
              <div data-testid="solid-bar" className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#f5c518]" style={{ width: `${data.solid}%` }} />
              </div>
              <span className="text-xs font-bold text-white/50">{data.course.examLabel}</span>
            </div>
          </section>

          {notice ? (
            <section className="rounded-2xl border border-white/10 bg-[#1a1a1a] p-4 text-sm text-white/70">
              <p className="font-extrabold text-white">Your progress now counts every content slide</p>
              <p className="mt-1">Title, outline, and closing slides do not. That is why your percentages can look lower. Nothing is lost.</p>
              <button type="button" className="mt-3 rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold" onClick={() => setNotice(false)}>
                Got it
              </button>
            </section>
          ) : null}

          <section id="topics">
            <h2 className="mb-2 text-sm font-extrabold">Topics</h2>
            <p className="mb-3 text-xs text-white/45">All topics · {data.solid}% · {data.topics.length} topics</p>
            <ul className="space-y-2">
              {data.topics.map((topic) => {
                const open = openId === topic.id;
                return (
                  <li key={topic.id} data-testid="topic-row" className="overflow-hidden rounded-2xl border border-white/10 bg-[#1c1c1c]">
                    <button type="button" className="flex w-full items-center gap-3 px-3 py-3 text-left" onClick={() => setOpenId(open ? null : topic.id)} aria-expanded={open}>
                      <SolidRing value={topic.solid} size={42} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-extrabold">{topic.title}</span>
                        <span className="text-xs text-white/50">{topic.solid}% solid</span>
                      </span>
                      <span className="text-white/40" aria-hidden>{open ? "▴" : "▾"}</span>
                    </button>
                    {open ? (
                      <div className="space-y-3 border-t border-white/8 px-3 py-3">
                        <p className="text-sm leading-relaxed text-white/70">{topic.summary}</p>
                        <p className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-white/8 px-2 py-1 text-[11px] font-bold text-white/70">
                          ▤ {topic.documentTitle}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <Link href={`/app/courses/${courseId}/probe`} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold">Check</Link>
                          <button type="button" className="rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-black" onClick={() => void practice(topic.id)}>Practice</button>
                          <button type="button" className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold" onClick={() => void ask(topic.id, `Explain ${topic.title} simply and tell me which page it is on`)}>Ask Dhi</button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {TILES.map((tile) => {
                            const existing = topic.materials.find((item) => item.kind === tile.kind);
                            if (tile.kind === "video") {
                              return (
                                <Link key={tile.kind} href="/app/videos" className="rounded-xl bg-white/5 px-3 py-3 text-xs font-bold">
                                  {tile.label}
                                </Link>
                              );
                            }
                            if (existing) {
                              return (
                                <Link key={tile.kind} href={`/app/artifacts/${existing.id}`} className="rounded-xl bg-white/5 px-3 py-3 text-xs font-bold">
                                  {tile.label}
                                </Link>
                              );
                            }
                            return (
                              <button key={tile.kind} type="button" className="rounded-xl bg-white/5 px-3 py-3 text-left text-xs font-bold" onClick={() => setModal({ topic, kind: tile.kind })}>
                                {tile.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="mx-auto max-w-md rounded-3xl border border-dashed border-white/15 p-4 text-center">
            <p className="text-sm font-extrabold">Practice exam for the whole course</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Link href={`/app/courses/${courseId}/exam`} className="rounded-full bg-white px-4 py-2 text-sm font-extrabold text-black">Practice exam</Link>
              <Link href={`/app/courses/${courseId}/plan`} className="rounded-full bg-white/10 px-4 py-2 text-sm font-bold">Study plan{data.plan ? ` · ${data.plan.percent}%` : ""}</Link>
            </div>
          </section>
        </div>

        <aside className="min-w-0 rounded-3xl border border-white/10 bg-[#1a1a1a] p-4 lg:sticky lg:top-20">
          <div className="flex items-center gap-2">
            <DhiMark className="size-8" />
            <p className="font-extrabold">Dhi</p>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-white/65">Ask about a topic. Dhi answers from your PDF and underlines the concepts you can click.</p>
          {weakest ? (
            <button
              type="button"
              className="mt-4 w-full rounded-2xl bg-white/8 px-3 py-3 text-left text-sm font-semibold text-white/90"
              onClick={() => void ask(weakest.id, `Explain ${weakest.title} simply and tell me which page it is on`)}
            >
              Explain {weakest.title} simply and tell me which page it is on
            </button>
          ) : null}
          <Link href={`/app/courses/${courseId}/plan`} className="mt-4 block text-center text-xs font-bold text-[#f0a020]">
            Open the study plan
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center">
      <form
        className="w-full max-w-md rounded-3xl bg-[#1e1e1e] p-5"
        onSubmit={(event) => {
          event.preventDefault();
          onCreate({ difficulty, count, note, proModel });
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold capitalize">New {kind === "flashcards" ? "flashcards" : kind}</h2>
            <p className="text-sm text-white/55">{topic.title}</p>
          </div>
          <button type="button" className="rounded-full px-2 py-1 text-sm" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <label className="mt-4 block text-xs font-bold text-white/50">Difficulty
          <select className="mt-1 w-full rounded-xl bg-black/40 px-3 py-2 text-sm" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>
        <label className="mt-3 block text-xs font-bold text-white/50">Count
          <input className="mt-1 w-full rounded-xl bg-black/40 px-3 py-2 text-sm" type="number" min={3} max={20} value={count} onChange={(event) => setCount(Number(event.target.value))} />
        </label>
        <label className="mt-3 block text-xs font-bold text-white/50">Note for Dhi
          <textarea className="mt-1 w-full rounded-xl bg-black/40 px-3 py-2 text-sm" rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Optional focus for this set" />
        </label>
        <label className="mt-3 flex items-center justify-between text-sm font-bold">
          Pro model
          <input type="checkbox" checked={proModel} onChange={(event) => setProModel(event.target.checked)} />
        </label>
        <button type="button" disabled={busy} className="mt-5 h-11 w-full rounded-full bg-[#f5c518] text-sm font-extrabold text-black disabled:opacity-60" onClick={() => onCreate({ difficulty, count, note, proModel })}>
          {busy ? "Creating…" : "Create · ⚡1"}
        </button>
      </form>
    </div>
  );
}
