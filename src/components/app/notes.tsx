/**
 * Prepared notes: the list (`/app/notes`) and the reader (`/app/notes/[id]`).
 *
 * The reward at the end of a chapter (docs/PRODUCT_FLOW.md §7): every topic in
 * simple words, key points, key terms, the student's own mix-ups with the
 * fix, a memory hook, a one-page revision sheet and a practice set with
 * tap-to-reveal answers. Read inside the app. Downloading a PDF is a paid
 * feature (Pro or a one-time unlock); the button explains that.
 */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { api } from "@/components/app/api";
import { Icon } from "@/components/app/marks";
import { SubjectChip } from "@/components/app/ui";

type ListItem = { id: string; title: string; subject: string; color: string; soft: string; emoji: string; preparedAt: string | null; sections: number };

type Notes = {
  chapterId: string;
  title: string;
  subject: string;
  color: string;
  soft: string;
  preparedAt: string | null;
  canDownload: boolean;
  notes: {
    builtWith: "ai" | "rules";
    intro: string;
    sections: {
      conceptId: string;
      title: string;
      simple: string;
      keyPoints: string[];
      terms: { term: string; meaning: string }[];
      mixUps: { wrong: string; fix: string }[];
      memoryHook: string | null;
      page: number | null;
    }[];
    revision: string[];
    practice: { prompt: string; answer: string; explanation: string }[];
  };
};

export function NotesList() {
  const [items, setItems] = useState<ListItem[] | null>(null);
  useEffect(() => {
    void api<ListItem[]>("/api/v1/notes").then(setItems).catch(() => setItems([]));
  }, []);
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-12 pt-2 sm:px-8">
      <h1 className="text-[30px] font-extrabold tracking-tight">Prepared notes</h1>
      <p className="mt-1 text-[15px] text-fg-2">Finish a chapter and Dhi turns your raw notes into clean notes made for you.</p>
      {items === null ? (
        <div className="neu mt-8 h-40 animate-pulse rounded-[28px]" />
      ) : items.length === 0 ? (
        <div className="neu mt-8 flex flex-col items-center rounded-[32px] px-6 py-12 text-center">
          <span className="float-soft neu-in grid size-20 place-items-center rounded-[26px] text-sun-deep"><Icon name="page" className="size-9" /></span>
          <h2 className="mt-6 text-xl font-extrabold">Your first notes are a chapter away</h2>
          <p className="mt-2 max-w-sm text-[15px] text-fg-2">Learn, revise and test every topic of one chapter. When you finish, your personal notes appear here.</p>
          <Link href="/app/subjects" className="sun-key mt-6 inline-flex h-12 items-center gap-2 rounded-2xl px-6 text-sm font-extrabold">Go to my subjects <Icon name="arrow" className="size-4" /></Link>
        </div>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2">
          {items.map((item, index) => (
            <li key={item.id} className="pop-in" style={{ animationDelay: `${index * 70}ms` }}>
              <Link href={`/app/notes/${item.id}`} className="neu-key group flex h-full flex-col overflow-hidden rounded-[28px]">
                <span className="relative block h-28" style={{ background: `linear-gradient(135deg, ${item.soft}, ${item.color}33)` }}>
                  <span className="absolute bottom-3 left-5 text-4xl font-extrabold opacity-80" style={{ color: item.color }}>{item.emoji}</span>
                </span>
                <span className="flex flex-1 flex-col p-5">
                  <SubjectChip name={item.subject} color={item.color} small />
                  <span className="mt-2 text-lg font-extrabold leading-snug">{item.title}</span>
                  <span className="mt-1 text-sm text-fg-3">{item.sections} topics · prepared {item.preparedAt ? new Date(item.preparedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function NotesReader({ chapterId }: { chapterId: string }) {
  const [data, setData] = useState<Notes | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    void api<Notes>(`/api/v1/notes/${chapterId}`).then(setData).catch((reason: Error) => setError(reason.message));
  }, [chapterId]);

  if (error) {
    return (
      <div className="mx-auto mt-10 max-w-lg px-4 text-center">
        <p className="neu rounded-[24px] px-6 py-6 text-[15px] font-semibold text-fg-2">{error}</p>
        <Link href={`/app/courses/${chapterId}`} className="sun-key mt-5 inline-flex h-12 items-center gap-2 rounded-2xl px-6 text-sm font-extrabold">Back to the chapter</Link>
      </div>
    );
  }
  if (!data) return <div className="mx-auto w-full max-w-3xl px-4 sm:px-8"><div className="neu h-96 animate-pulse rounded-[32px]" /></div>;
  const { notes } = data;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-2 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/app/notes" className="inline-flex items-center gap-1.5 text-sm font-bold text-fg-3 hover:text-fg"><Icon name="back" className="size-4" /> Prepared notes</Link>
        <button type="button" onClick={() => setLocked(true)} className="neu-key inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold">
          <Icon name="upload" className="size-4 rotate-180" /> Download PDF
          {!data.canDownload ? <span className="rounded-full bg-sun-soft px-2 py-0.5 text-[10px] font-extrabold uppercase text-amber-ink">Pro</span> : null}
        </button>
      </div>

      <article className="mt-4">
        <header className="rise-in relative overflow-hidden rounded-[36px] p-8 sm:p-10" style={{ background: `linear-gradient(140deg, ${data.soft}, #eef1f6 70%)`, boxShadow: "var(--neu-raise)" }}>
          <SubjectChip name={data.subject} color={data.color} />
          <h1 className="mt-4 text-[32px] font-extrabold leading-tight tracking-tight sm:text-[40px]">{data.title}</h1>
          <p className="mt-1 text-sm font-bold text-fg-3">Your personal notes{data.preparedAt ? ` · ${new Date(data.preparedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}` : ""}</p>
          <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-fg-2">{notes.intro}</p>
          <nav aria-label="Topics" className="mt-6 flex flex-wrap gap-2">
            {notes.sections.map((section, index) => (
              <a key={section.conceptId} href={`#topic-${index + 1}`} className="neu-sm rounded-full px-3 py-1.5 text-xs font-bold text-fg-2 hover:text-fg">{index + 1}. {section.title}</a>
            ))}
          </nav>
        </header>

        {notes.sections.map((section, index) => (
          <section key={section.conceptId} id={`topic-${index + 1}`} className="neu mt-8 scroll-mt-24 rounded-[32px] p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-lg font-extrabold" style={{ background: data.soft, color: data.color }}>{index + 1}</span>
              <div className="min-w-0">
                <h2 className="text-[22px] font-extrabold leading-snug">{section.title}</h2>
                {section.page ? <p className="text-xs font-bold text-fg-3">From your notes, page {section.page}</p> : null}
              </div>
            </div>

            <p className="mt-5 text-xs font-extrabold uppercase tracking-[0.14em] text-fg-3">In simple words</p>
            <p className="mt-2 text-[17px] leading-[1.75] text-fg">{section.simple}</p>

            <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.14em] text-fg-3">Key points</p>
            <ul className="mt-3 space-y-2.5">
              {section.keyPoints.map((point) => (
                <li key={point} className="flex gap-3 text-[15px] leading-relaxed">
                  <span className="mt-2 size-2 shrink-0 rounded-full" style={{ background: data.color }} />
                  {point}
                </li>
              ))}
            </ul>

            {section.terms.length > 0 ? (
              <>
                <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.14em] text-fg-3">Key terms</p>
                <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                  {section.terms.map((term) => (
                    <div key={term.term} className="neu-in-sm rounded-2xl px-4 py-3">
                      <dt className="text-sm font-extrabold" style={{ color: data.color }}>{term.term}</dt>
                      <dd className="mt-0.5 text-[13px] leading-snug text-fg-2">{term.meaning}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : null}

            {section.mixUps.length > 0 ? (
              <>
                <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.14em] text-clay-ink">Your mix-ups, fixed</p>
                <ul className="mt-3 space-y-3">
                  {section.mixUps.map((mix) => (
                    <li key={mix.wrong} className="rounded-2xl bg-clay-soft/60 px-4 py-3">
                      <p className="text-sm font-bold text-clay-ink">{mix.wrong}</p>
                      <p className="mt-1 text-[15px] leading-relaxed text-fg">{mix.fix}</p>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            {section.memoryHook ? (
              <div className="mt-6 flex gap-3 rounded-2xl bg-sun-soft px-4 py-4">
                <Icon name="spark" className="mt-0.5 size-5 shrink-0 text-sun-deep" />
                <p className="text-[15px] font-semibold leading-relaxed text-amber-ink"><span className="font-extrabold">Remember it: </span>{section.memoryHook}</p>
              </div>
            ) : null}
          </section>
        ))}

        <section className="neu mt-8 rounded-[32px] p-6 sm:p-8">
          <h2 className="flex items-center gap-2 text-[22px] font-extrabold"><Icon name="flame" className="size-5 text-[#ff7a1a]" /> The night before</h2>
          <p className="mt-1 text-sm text-fg-3">Read these once, slowly. That&apos;s the whole chapter.</p>
          <ol className="mt-5 space-y-3">
            {notes.revision.map((line, index) => (
              <li key={line} className="flex gap-3 text-[15px] leading-relaxed">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-chip text-xs font-extrabold text-fg-2">{index + 1}</span>
                {line}
              </li>
            ))}
          </ol>
        </section>

        {notes.practice.length > 0 ? (
          <section className="neu mt-8 rounded-[32px] p-6 sm:p-8">
            <h2 className="text-[22px] font-extrabold">One more try</h2>
            <p className="mt-1 text-sm text-fg-3">The questions you got wrong. Think first, then tap to check.</p>
            <ul className="mt-5 space-y-3">
              {notes.practice.map((item, index) => {
                const open = revealed.has(index);
                return (
                  <li key={item.prompt}>
                    <button type="button" onClick={() => setRevealed((current) => new Set(current).add(index))} className={`w-full rounded-2xl p-4 text-left ${open ? "neu-in-sm" : "neu-key"}`}>
                      <span className="block text-[15px] font-bold">{item.prompt}</span>
                      {open ? (
                        <span className="sweep mt-3 block">
                          <span className="block font-extrabold text-mint-ink">{item.answer}</span>
                          <span className="mt-1 block text-sm leading-relaxed text-fg-2">{item.explanation}</span>
                        </span>
                      ) : (
                        <span className="mt-2 block text-xs font-bold text-fg-3">Tap to see the answer</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </article>

      {locked ? (
        <div role="dialog" aria-modal="true" aria-label="Download your notes" className="fixed inset-0 z-[85] grid place-items-center bg-canvas/80 px-4 backdrop-blur-sm" onClick={() => setLocked(false)}>
          <div className="pop-in neu w-full max-w-sm rounded-[32px] p-7 text-center" onClick={(event) => event.stopPropagation()}>
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-sun-soft text-sun-deep"><Icon name="page" className="size-8" /></span>
            <h2 className="mt-5 text-xl font-extrabold">{data.canDownload ? "Downloads are almost here" : "Keep your notes as a PDF"}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-fg-2">
              {data.canDownload
                ? "PDF export is being finished. Your notes stay here in the app meanwhile."
                : "Your notes are always free to read here in the app. Downloading them as a PDF comes with Pro, or a small one-time unlock per chapter."}
            </p>
            {!data.canDownload ? <Link href="/#pricing" className="sun-key mt-6 flex h-12 items-center justify-center rounded-2xl text-sm font-extrabold">See Pro</Link> : null}
            <button type="button" onClick={() => setLocked(false)} className="mt-3 text-sm font-bold text-fg-3 hover:text-fg">Keep reading in the app</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
