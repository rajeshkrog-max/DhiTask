/**
 * The soft upload panel: drop or choose a PDF and Dhi reads it.
 *
 * Files always land in one subject and one chapter (docs/PRODUCT_FLOW.md):
 * - `courseId` given → the file is added to that chapter;
 * - `subject` given → a new chapter in that subject;
 * - neither → Dhi detects the subject, and the student can change it with
 *   one tap before moving on.
 * With `onDone` the parent decides what happens next; otherwise the chapter
 * page opens. No exam or date questions here: planning asks those.
 */
"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { announce, api } from "@/components/app/api";
import { DhiMark, Icon } from "@/components/app/marks";
import { subjectStyle } from "@/lib/subjects";

export type Uploaded = { courseId: string; title: string; subject: string; conceptCount: number };

const SUBJECTS = ["Physics", "Chemistry", "Biology", "Maths", "Science", "English", "Hindi", "History", "Geography", "Economics"];

export function UploadPanel({
  compact = false,
  subject,
  courseId,
  onDone,
  onBusy,
}: {
  compact?: boolean;
  subject?: string;
  courseId?: string;
  onDone?: (created: Uploaded) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Uploaded | null>(null);

  function busyState(value: boolean) {
    setBusy(value);
    onBusy?.(value);
  }

  async function take(file: File | undefined | null) {
    setError(null);
    if (!file || busy) return;
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") {
      setError("That isn't a PDF. Save or scan your notes as a PDF first.");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError("That file is over 12 MB. Try one chapter at a time.");
      return;
    }
    setFileName(file.name);
    busyState(true);
    const body = new FormData();
    body.set("file", file);
    if (subject) body.set("subject", subject);
    if (courseId) body.set("courseId", courseId);
    try {
      const created = await api<{ courseId: string; conceptCount: number; ocrPages: number; subject: string; duplicate: boolean }>("/api/v1/documents/upload", { method: "POST", body });
      const chapter = await api<{ title: string }>(`/api/v1/chapters/${created.courseId}`);
      const result: Uploaded = { courseId: created.courseId, title: chapter.title, subject: created.subject, conceptCount: created.conceptCount };
      announce(created.duplicate ? "You already added this file. Opening that chapter." : created.ocrPages > 0 ? `Read ${created.ocrPages} handwritten or scanned pages · ${created.conceptCount} topics` : `Dhi found ${created.conceptCount} topics`);
      busyState(false);
      if (!subject && !courseId && !created.duplicate) {
        setPlaced(result);
        return;
      }
      finish(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Upload failed");
      busyState(false);
    }
  }

  function finish(result: Uploaded) {
    if (onDone) onDone(result);
    else router.push(`/app/courses/${result.courseId}`);
  }

  async function move(next: string) {
    if (!placed) return;
    await api(`/api/v1/chapters/${placed.courseId}`, { method: "PATCH", body: JSON.stringify({ subject: next }) });
    setPlaced({ ...placed, subject: next });
  }

  if (placed) {
    const style = subjectStyle(placed.subject);
    return (
      <div className="msg-in neu rounded-[32px] p-6">
        <div className="flex items-center gap-4">
          <span className="grid size-14 place-items-center rounded-2xl text-lg font-extrabold" style={{ background: style.soft, color: style.color }}>{style.emoji}</span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-fg-3">Dhi filed it under</p>
            <p className="text-xl font-extrabold" style={{ color: style.color }}>{placed.subject} <span className="text-fg">› {placed.title}</span></p>
          </div>
        </div>
        <p className="mt-5 text-sm font-bold text-fg-2">Wrong subject? Tap the right one:</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {SUBJECTS.map((name) => (
            <button key={name} type="button" aria-pressed={placed.subject === name} onClick={() => void move(name)} className={`neu-key h-9 rounded-xl px-3 text-sm font-bold ${placed.subject === name ? "text-fg" : "text-fg-3"}`}>
              {name}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => finish(placed)} className="sun-key mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[15px] font-extrabold">
          Open the chapter <Icon name="arrow" className="size-4" />
        </button>
      </div>
    );
  }

  return (
    <div className={compact ? "" : "neu rounded-[32px] p-3 sm:p-4"}>
      <label
        className={`neu-in flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[26px] px-6 text-center transition-transform ${compact ? "min-h-40 py-6" : "min-h-56 py-9"} ${over ? "scale-[0.99]" : ""} ${busy ? "cursor-wait" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void take(event.dataTransfer.files?.[0]);
        }}
      >
        <span className={`neu-sm grid size-16 place-items-center rounded-[22px] ${busy ? "animate-pulse" : ""}`}>
          <DhiMark className="size-11" />
        </span>
        <span className="text-[18px] font-extrabold tracking-tight">{busy ? "Dhi is reading your notes…" : courseId ? "Add another file to this chapter" : "Drop your notes here"}</span>
        <span className="max-w-sm text-sm font-medium text-fg-3">
          {busy ? `${fileName ?? "Your PDF"} · finding topics and writing questions. Handwritten files take up to 2 minutes.` : "NCERT chapter, coaching module or handwritten notes. One chapter, PDF, up to 12 MB."}
        </span>
        {!busy ? <span className="neu-key mt-1 inline-flex h-11 items-center gap-2 rounded-2xl px-5 text-sm font-bold"><Icon name="upload" className="size-4" /> Choose a PDF</span> : null}
        <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(event) => void take(event.target.files?.[0])} />
      </label>
      {error ? <p className="mx-2 mt-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">{error}</p> : null}
    </div>
  );
}
