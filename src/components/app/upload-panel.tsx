/**
 * The soft upload panel: drop or choose a PDF, pick the exam and date, and
 * Dhi builds the course. Used on the home screen and on `/app/upload`.
 *
 * The exam is pre-picked from the welcome chat (NEET, JEE, board…) so most
 * students only drop a file and press one button.
 */
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { announce, api } from "@/components/app/api";
import { DhiMark, Icon } from "@/components/app/marks";

const TRACKS = [
  { id: "neet", label: "NEET" },
  { id: "jee", label: "JEE" },
  { id: "cbse", label: "CBSE" },
  { id: "icse", label: "ICSE" },
  { id: "university", label: "College" },
  { id: "upsc", label: "UPSC" },
] as const;

type Track = (typeof TRACKS)[number]["id"];

function defaultExamDate() {
  const date = new Date();
  date.setDate(date.getDate() + 30);
  return date.toISOString().slice(0, 10);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Welcome-chat answers → the most likely exam track. */
function guessTrack(profile: { targetExams: string[]; board: string | null } | null): Track {
  if (!profile) return "cbse";
  if (profile.targetExams.includes("NEET")) return "neet";
  if (profile.targetExams.includes("JEE")) return "jee";
  if (profile.board === "ICSE") return "icse";
  if (profile.board === "University") return "university";
  return "cbse";
}

export function UploadPanel({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [track, setTrack] = useState<Track>("cbse");
  const [examDate, setExamDate] = useState(defaultExamDate);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    void api<{ targetExams: string[]; board: string | null } | null>("/api/v1/me/profile")
      .then((profile) => setTrack(guessTrack(profile)))
      .catch(() => undefined);
  }, []);

  function take(next: File | undefined | null) {
    setError(null);
    if (!next) return;
    if (!/\.pdf$/i.test(next.name) && next.type !== "application/pdf") {
      setError("That isn't a PDF. Save or scan your notes as a PDF first.");
      return;
    }
    if (next.size > 12 * 1024 * 1024) {
      setError("That file is over 12 MB. Try a smaller chapter.");
      return;
    }
    setFile(next);
  }

  async function submit() {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.set("file", file);
    body.set("examTrack", track);
    body.set("examDate", examDate);
    try {
      const created = await api<{ courseId: string; conceptCount: number; ocrPages: number }>("/api/v1/documents/upload", { method: "POST", body });
      announce(created.ocrPages > 0 ? `Read ${created.ocrPages} handwritten or scanned pages · ${created.conceptCount} topics` : `Course ready · ${created.conceptCount} topics`);
      router.push(`/app/courses/${created.courseId}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Upload failed");
      setBusy(false);
    }
  }

  return (
    <div className="neu rounded-[32px] p-3 sm:p-4">
      <label
        className={`neu-in flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[26px] px-6 text-center transition-[transform] ${compact ? "min-h-44 py-7" : "min-h-56 py-9"} ${over ? "scale-[0.99]" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          take(event.dataTransfer.files?.[0]);
        }}
      >
        <span className={`neu-sm grid size-16 place-items-center rounded-[22px] ${busy ? "animate-pulse" : ""}`}>
          {file ? <span className="grid size-10 place-items-center rounded-xl bg-mint text-white"><Icon name="page" className="size-5" /></span> : <DhiMark className="size-11" />}
        </span>
        <span className="text-[19px] font-extrabold tracking-tight">{busy ? "Dhi is reading your notes…" : file ? file.name : "Drop your notes here"}</span>
        <span className="max-w-sm text-sm font-medium text-fg-3">
          {busy
            ? "Finding topics and writing questions. Big or handwritten files take up to 2 minutes."
            : file
              ? `${(file.size / 1024 / 1024).toFixed(1)} MB · tap to change`
              : "NCERT chapters, coaching modules, even handwritten notes. PDF, up to 12 MB."}
        </span>
        {!file && !busy ? <span className="neu-key mt-1 inline-flex h-11 items-center gap-2 rounded-2xl px-5 text-sm font-bold"><Icon name="upload" className="size-4" /> Choose a PDF</span> : null}
        <input className="sr-only" type="file" accept="application/pdf,.pdf" disabled={busy} onChange={(event) => take(event.target.files?.[0])} />
      </label>

      {file && !busy ? (
        <div className="msg-in space-y-4 px-2 pb-2 pt-5 sm:px-3">
          <fieldset>
            <legend className="text-sm font-bold text-fg-2">Which exam is it for?</legend>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {TRACKS.map((item) => (
                <button key={item.id} type="button" aria-pressed={track === item.id} onClick={() => setTrack(item.id)} className={`neu-key h-10 rounded-xl px-4 text-sm font-bold ${track === item.id ? "text-fg" : "text-fg-3"}`}>
                  {item.label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block flex-1 text-sm font-bold text-fg-2">
              Exam date
              <input type="date" min={today()} value={examDate} onChange={(event) => setExamDate(event.target.value)} className="neu-in-sm mt-2 h-12 w-full rounded-2xl px-4 text-[15px] font-semibold text-fg outline-none" />
            </label>
            <button type="button" onClick={() => void submit()} className="sun-key inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-7 text-[15px] font-extrabold">
              Build my course <Icon name="arrow" className="size-4" />
            </button>
          </div>
        </div>
      ) : null}
      {error ? <p className="mx-2 mt-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">{error}</p> : null}
    </div>
  );
}
