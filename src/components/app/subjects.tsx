/**
 * My subjects (`/app/subjects`) and one subject (`/app/subjects/[name]`).
 *
 * Every file lives in a subject › chapter (docs/PRODUCT_FLOW.md): Maths never
 * mixes with English. A chapter can exist before it has notes ("Needs notes").
 * Reads `GET /api/v1/subjects`; adds chapters with `POST /api/v1/chapters`.
 */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api } from "@/components/app/api";
import { Icon, SolidRing } from "@/components/app/marks";
import { UploadPanel } from "@/components/app/upload-panel";
import { canonicalSubject, subjectStyle } from "@/lib/subjects";

type Chapter = { id: string; title: string; subject: string; status: "planned" | "active" | "prepared"; sample: boolean; topicCount: number; fileCount: number; progress: number };
type Subject = { name: string; color: string; soft: string; emoji: string; chapters: Chapter[]; progress: number };

const SUGGESTED = ["Physics", "Chemistry", "Biology", "Maths", "English", "Hindi", "History", "Geography", "Economics", "Computer science"];

export function SubjectsScreen() {
  const router = useRouter();
  const [subjects, setSubjects] = useState<Subject[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [chapter, setChapter] = useState("");

  useEffect(() => {
    void api<Subject[]>("/api/v1/subjects").then(setSubjects).catch(() => setSubjects([]));
  }, []);

  async function add() {
    if (!name.trim() || !chapter.trim()) return;
    await api("/api/v1/chapters", { method: "POST", body: JSON.stringify({ subject: name, title: chapter }) });
    router.push(`/app/subjects/${encodeURIComponent(canonicalSubject(name))}`);
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-12 pt-2 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-extrabold tracking-tight">My subjects</h1>
          <p className="mt-1 text-[15px] text-fg-2">Each subject keeps its own chapters and notes, neatly apart.</p>
        </div>
        <button type="button" onClick={() => setAdding((value) => !value)} className="neu-key inline-flex h-12 items-center gap-2 rounded-2xl px-5 text-sm font-extrabold">
          <Icon name="plus" className="size-4" /> Add a subject
        </button>
      </header>

      {adding ? (
        <section className="msg-in neu mt-6 space-y-4 rounded-[28px] p-5">
          <div className="flex flex-wrap gap-2">
            {SUGGESTED.map((option) => (
              <button key={option} type="button" aria-pressed={name === option} onClick={() => setName(option)} className={`neu-key h-10 rounded-xl px-3.5 text-sm font-bold ${name === option ? "text-fg" : "text-fg-3"}`}>
                <span className="mr-1.5 inline-block size-2 rounded-full" style={{ background: subjectStyle(option).color }} />
                {option}
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <label className="text-sm font-bold text-fg-2">Subject
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Physics" className="neu-in-sm mt-1.5 h-12 w-full rounded-2xl px-4 text-[15px] font-semibold text-fg outline-none" />
            </label>
            <label className="text-sm font-bold text-fg-2">First chapter
              <input value={chapter} onChange={(event) => setChapter(event.target.value)} placeholder="e.g. Motion" className="neu-in-sm mt-1.5 h-12 w-full rounded-2xl px-4 text-[15px] font-semibold text-fg outline-none" />
            </label>
            <button type="button" disabled={!name.trim() || !chapter.trim()} onClick={() => void add()} className="sun-key h-12 self-end rounded-2xl px-6 text-sm font-extrabold disabled:opacity-45">Add</button>
          </div>
        </section>
      ) : null}

      {subjects === null ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((key) => <div key={key} className="neu h-44 animate-pulse rounded-[28px]" />)}</div>
      ) : subjects.length === 0 ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="neu rounded-[32px] p-7">
            <h2 className="text-xl font-extrabold">Start with one chapter</h2>
            <p className="mt-2 text-[15px] text-fg-2">Drop the notes for one chapter. Dhi files it under the right subject and finds the topics.</p>
            <div className="mt-5"><UploadPanel compact /></div>
          </div>
          <div className="neu flex flex-col justify-center rounded-[32px] p-7">
            <h2 className="text-xl font-extrabold">Or plan first</h2>
            <p className="mt-2 text-[15px] text-fg-2">Start a 7-day plan with one subject and add notes as you go.</p>
            <Link href="/app/plan/start" className="sun-key mt-5 inline-flex h-12 w-fit items-center gap-2 rounded-2xl px-6 text-sm font-extrabold">Start my 7-day plan <Icon name="arrow" className="size-4" /></Link>
          </div>
        </div>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((subject, index) => (
            <li key={subject.name} className="pop-in" style={{ animationDelay: `${index * 70}ms` }}>
              <Link href={`/app/subjects/${encodeURIComponent(subject.name)}`} className="neu-key group flex h-full flex-col rounded-[28px] p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-14 place-items-center rounded-2xl text-xl font-extrabold" style={{ background: subject.soft, color: subject.color }}>{subject.emoji}</span>
                  <SolidRing value={subject.progress} size={52} />
                </div>
                <h2 className="mt-4 text-xl font-extrabold">{subject.name}</h2>
                <p className="mt-0.5 text-sm font-semibold text-fg-3">
                  {subject.chapters.length} chapter{subject.chapters.length === 1 ? "" : "s"}
                  {subject.chapters.some((item) => item.status === "prepared") ? ` · ${subject.chapters.filter((item) => item.status === "prepared").length} prepared` : ""}
                </p>
                <ul className="mt-4 space-y-1.5">
                  {subject.chapters.slice(0, 3).map((item) => (
                    <li key={item.id} className="flex items-center gap-2 text-sm">
                      <span className="size-1.5 shrink-0 rounded-full" style={{ background: subject.color }} />
                      <span className="truncate font-semibold text-fg-2">{item.title}</span>
                    </li>
                  ))}
                  {subject.chapters.length > 3 ? <li className="text-xs font-bold text-fg-3">+{subject.chapters.length - 3} more</li> : null}
                </ul>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SubjectScreen({ name }: { name: string }) {
  const router = useRouter();
  const subjectName = canonicalSubject(name);
  const style = subjectStyle(subjectName);
  const [subject, setSubject] = useState<Subject | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<"none" | "upload" | "name">("none");

  function load() {
    void api<Subject[]>("/api/v1/subjects").then((rows) => {
      setSubject(rows.find((row) => row.name === subjectName) ?? null);
      setLoaded(true);
    });
  }

  useEffect(load, [subjectName]);

  async function addPlanned() {
    if (title.trim().length < 2) return;
    await api("/api/v1/chapters", { method: "POST", body: JSON.stringify({ subject: subjectName, title }) });
    setTitle("");
    setMode("none");
    announce("Chapter added. Upload its notes when you're ready.");
    load();
  }

  const chapters = subject?.chapters ?? [];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-12 pt-2 sm:px-8">
      <Link href="/app/subjects" className="inline-flex items-center gap-1.5 text-sm font-bold text-fg-3 hover:text-fg"><Icon name="back" className="size-4" /> My subjects</Link>
      <header className="mt-3 flex items-center gap-4">
        <span className="grid size-16 place-items-center rounded-[22px] text-2xl font-extrabold" style={{ background: style.soft, color: style.color }}>{style.emoji}</span>
        <div>
          <h1 className="text-[30px] font-extrabold tracking-tight">{subjectName}</h1>
          <p className="text-[15px] text-fg-2">{chapters.length} chapter{chapters.length === 1 ? "" : "s"}</p>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" aria-pressed={mode === "upload"} onClick={() => setMode(mode === "upload" ? "none" : "upload")} className="neu-key inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-extrabold"><Icon name="upload" className="size-4" /> Upload a chapter</button>
        <button type="button" aria-pressed={mode === "name"} onClick={() => setMode(mode === "name" ? "none" : "name")} className="neu-key inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-extrabold"><Icon name="plus" className="size-4" /> Add a chapter name</button>
      </div>
      {mode === "upload" ? <div className="msg-in mt-4"><UploadPanel subject={subjectName} /></div> : null}
      {mode === "name" ? (
        <div className="msg-in neu mt-4 flex flex-col gap-3 rounded-[24px] p-4 sm:flex-row">
          <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void addPlanned()} placeholder="Chapter name, e.g. Electricity" className="neu-in-sm h-12 flex-1 rounded-2xl px-4 text-[15px] font-semibold outline-none" />
          <button type="button" onClick={() => void addPlanned()} disabled={title.trim().length < 2} className="sun-key h-12 rounded-2xl px-6 text-sm font-extrabold disabled:opacity-45">Add chapter</button>
        </div>
      ) : null}

      {loaded && chapters.length === 0 && mode === "none" ? (
        <p className="mt-8 rounded-[24px] bg-chip px-5 py-5 text-[15px] font-semibold text-fg-3">No chapters yet. Upload one, or add chapter names now and their notes later.</p>
      ) : null}

      <ul className="mt-8 space-y-4">
        {chapters.map((chapter, index) => (
          <li key={chapter.id} className="pop-in" style={{ animationDelay: `${index * 60}ms` }}>
            <button type="button" onClick={() => router.push(`/app/courses/${chapter.id}`)} className="neu-key flex w-full items-center gap-4 rounded-[24px] p-4 text-left">
              <SolidRing value={chapter.progress} size={56} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-extrabold">{chapter.title}</span>
                <span className="mt-0.5 block text-sm font-semibold text-fg-3">
                  {chapter.status === "planned" ? "Needs notes" : `${chapter.topicCount} topics · ${chapter.fileCount} file${chapter.fileCount === 1 ? "" : "s"}`}
                  {chapter.sample ? " · ready chapter" : ""}
                </span>
              </span>
              {chapter.status === "prepared" ? (
                <span className="rounded-full bg-mint-soft px-3 py-1 text-xs font-extrabold text-mint-ink">Prepared</span>
              ) : chapter.status === "planned" ? (
                <span className="rounded-full bg-sun-soft px-3 py-1 text-xs font-extrabold text-amber-ink">Add notes</span>
              ) : null}
              <Icon name="arrow" className="size-5 shrink-0 text-fg-3" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
