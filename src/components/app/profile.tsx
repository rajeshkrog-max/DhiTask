/**
 * Profile and settings (`/app/profile`).
 *
 * Responsibility: show the student ID, today's usage (energy, smart answers),
 * progress (XP, streak, questions, 7-day activity), what Dhi knows about the
 * student (editable), and settings: language, daily study time, redo the
 * welcome chat, sign out.
 *
 * Reads `GET /api/v1/me`, `/api/v1/me/profile`, `/api/v1/me/usage`.
 * Writes `PUT /api/v1/me/profile`.
 */
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { announce, api, refreshShell } from "@/components/app/api";
import { Avatar, Icon, type IconName } from "@/components/app/marks";
import { Chip } from "@/components/app/welcome";
import {
  BOARDS,
  DAILY_MINUTES,
  EXAM_FEELINGS,
  EXTRA_CLASSES,
  GRADES,
  HOMEWORK,
  minutesLabel,
  SCHOOL_UNTIL,
  STRUGGLES,
  SUBJECTS,
  TARGET_EXAMS,
} from "@/lib/student-options";

type Profile = {
  studentCode: string;
  fullName: string;
  callName: string;
  grade: string | null;
  board: string | null;
  targetExams: string[];
  school: string | null;
  hardSubjects: string[];
  struggles: string[];
  schoolUntil: string | null;
  extraClasses: string | null;
  homeworkLoad: string | null;
  examFeeling: string | null;
  dailyMinutes: number;
  language: "english" | "hinglish";
  email: string;
  createdAt: string;
};

type Usage = {
  today: { energy: { used: number; limit: number; remaining: number }; smartAnswers: { used: number; limit: number; remaining: number } };
  xp: number;
  level: number;
  streak: number;
  courses: number;
  questionsAnswered: number;
  correctRate: number | null;
  week: { date: string; xp: number }[];
  memberSince: string;
};

type Me = { user: { tier: string }; auth: "demo" | "better-auth" };

export function ProfileScreen() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [draft, setDraft] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void api<Profile | null>("/api/v1/me/profile").then(setProfile).catch(() => undefined);
    void api<Usage>("/api/v1/me/usage").then(setUsage).catch(() => undefined);
    void api<Me>("/api/v1/me").then(setMe).catch(() => undefined);
  }, []);

  async function save(next: Profile, message = "Saved") {
    setBusy(true);
    try {
      const saved = await api<Profile>("/api/v1/me/profile", { method: "PUT", body: JSON.stringify({ ...next, school: next.school?.trim() || null }) });
      setProfile(saved);
      setDraft(null);
      refreshShell();
      announce(message);
    } catch (reason) {
      announce(reason instanceof Error ? reason.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  async function redoWelcome() {
    if (!profile) return;
    await api("/api/v1/me/profile", { method: "PUT", body: JSON.stringify({ ...profile, finished: false }) });
    refreshShell();
    router.push("/app/welcome");
  }

  async function signOut() {
    if (me?.auth !== "better-auth") {
      announce("Demo mode: there is no real account to sign out of yet.");
      return;
    }
    await fetch("/api/auth/sign-out", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => undefined);
    router.replace("/login");
  }

  const editing = draft !== null;
  const maxXp = Math.max(10, ...(usage?.week.map((day) => day.xp) ?? [0]));

  return (
    <div className="mx-auto w-full max-w-4xl space-y-7 px-4 pb-12 pt-2 sm:px-8">
      <section className="neu rise-in flex flex-col gap-6 rounded-[32px] p-6 sm:flex-row sm:items-center sm:p-8">
        <span className="neu-in grid size-24 shrink-0 place-items-center rounded-[28px]">
          <Avatar name={profile?.callName ?? "S"} className="size-[72px] text-3xl" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] font-extrabold tracking-tight">{profile?.callName ?? "Your profile"}</h1>
          <p className="mt-0.5 text-[15px] font-medium text-fg-2">
            {[profile?.fullName, profile?.grade, profile?.board].filter(Boolean).join(" · ") || "Finish the welcome chat to fill this in."}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            {profile ? (
              <button
                type="button"
                className="neu-key inline-flex h-10 items-center gap-2 rounded-xl px-3.5 font-mono text-sm font-bold tracking-wider"
                title="Copy student ID"
                onClick={() => {
                  void navigator.clipboard?.writeText(profile.studentCode).then(() => {
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1600);
                  });
                }}
              >
                <Icon name="idcard" className="size-4 text-sun-deep" />
                {profile.studentCode}
                <span className="font-sans text-xs font-semibold text-fg-3">{copied ? "Copied" : "Copy"}</span>
              </button>
            ) : null}
            <span className="neu-in-sm inline-flex h-10 items-center rounded-xl px-3.5 text-sm font-bold capitalize text-fg-2">{me?.user.tier ?? "free"} plan</span>
            {usage ? <span className="neu-in-sm inline-flex h-10 items-center rounded-xl px-3.5 text-sm font-bold text-fg-2">Since {new Date(usage.memberSince).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}</span> : null}
          </div>
        </div>
      </section>

      <section aria-labelledby="usage-title" className="space-y-4">
        <h2 id="usage-title" className="text-lg font-extrabold">Today&apos;s usage</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Meter icon="bolt" label="Energy" hint="Used when Dhi builds a plan, guide or quiz" used={usage?.today.energy.used} limit={usage?.today.energy.limit} />
          <Meter icon="chat" label="Smart answers" hint="Detailed answers from Dhi in chat" used={usage?.today.smartAnswers.used} limit={usage?.today.smartAnswers.limit} />
        </div>
        <p className="text-xs font-semibold text-fg-3">Both refill at midnight IST.</p>
      </section>

      <section aria-labelledby="progress-title" className="space-y-4">
        <h2 id="progress-title" className="text-lg font-extrabold">Your progress</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Level" value={usage ? String(usage.level) : "–"} sub={usage ? `${usage.xp} XP` : ""} />
          <Stat label="Streak" value={usage ? `${usage.streak}` : "–"} sub={usage?.streak === 1 ? "day" : "days"} />
          <Stat label="Questions" value={usage ? String(usage.questionsAnswered) : "–"} sub={usage?.correctRate != null ? `${usage.correctRate}% right` : "answered"} />
          <Stat label="Courses" value={usage ? String(usage.courses) : "–"} sub="from your notes" />
        </div>
        <div className="neu rounded-[28px] p-6">
          <p className="text-sm font-bold text-fg-2">XP earned, last 7 days</p>
          <div className="mt-5 flex h-36 items-end gap-3">
            {(usage?.week ?? Array.from({ length: 7 }, (_, at) => ({ date: String(at), xp: 0 }))).map((day) => (
              <div key={day.date} className="flex h-full flex-1 flex-col items-center gap-2">
                <div className="neu-in-sm relative flex w-full max-w-10 flex-1 items-end overflow-hidden rounded-xl">
                  <div className="w-full rounded-xl bg-gradient-to-t from-[#f5a91f] to-[#ffcd57] transition-[height] duration-700" style={{ height: `${day.xp === 0 ? 0 : Math.max(8, (day.xp / maxXp) * 100)}%` }} title={`${day.xp} XP`} />
                </div>
                <span className="text-[11px] font-bold text-fg-3">{day.date.length === 10 ? new Date(`${day.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short" }) : "·"}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="about-title" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="about-title" className="text-lg font-extrabold">What Dhi knows about you</h2>
          {profile && !editing ? (
            <button type="button" className="neu-key inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-bold" onClick={() => setDraft(profile)}>
              <Icon name="pencil" className="size-4" /> Edit
            </button>
          ) : null}
        </div>
        <p className="-mt-2 text-sm text-fg-3">Dhi uses this to choose examples, pace and tone. Only you can see it.</p>
        {!profile ? (
          <div className="neu rounded-[28px] p-6 text-[15px] text-fg-2">Nothing yet.</div>
        ) : editing && draft ? (
          <div className="neu space-y-6 rounded-[28px] p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Full name" value={draft.fullName} onChange={(value) => setDraft({ ...draft, fullName: value })} />
              <TextField label="Dhi calls you" value={draft.callName} onChange={(value) => setDraft({ ...draft, callName: value })} />
              <TextField label="School or college" value={draft.school ?? ""} onChange={(value) => setDraft({ ...draft, school: value })} />
            </div>
            <Pick label="Class" options={GRADES} value={draft.grade} onPick={(value) => setDraft({ ...draft, grade: value })} />
            <Pick label="Board" options={BOARDS} value={draft.board} onPick={(value) => setDraft({ ...draft, board: value })} />
            <Many label="Preparing for" options={TARGET_EXAMS} values={draft.targetExams} onChange={(values) => setDraft({ ...draft, targetExams: values })} />
            <Many label="Tough subjects" options={[...new Set([...SUBJECTS, ...draft.hardSubjects])]} values={draft.hardSubjects} onChange={(values) => setDraft({ ...draft, hardSubjects: values })} />
            <Many label="Hardest part of studying" options={STRUGGLES} values={draft.struggles} onChange={(values) => setDraft({ ...draft, struggles: values })} />
            <Pick label="School day" options={SCHOOL_UNTIL} value={draft.schoolUntil} onPick={(value) => setDraft({ ...draft, schoolUntil: value })} />
            <Pick label="Extra classes" options={EXTRA_CLASSES} value={draft.extraClasses} onPick={(value) => setDraft({ ...draft, extraClasses: value })} />
            <Pick label="Homework" options={HOMEWORK} value={draft.homeworkLoad} onPick={(value) => setDraft({ ...draft, homeworkLoad: value })} />
            <Pick label="Exams feel" options={EXAM_FEELINGS} value={draft.examFeeling} onPick={(value) => setDraft({ ...draft, examFeeling: value })} />
            <div className="flex flex-wrap justify-end gap-3">
              <button type="button" className="neu-key h-12 rounded-2xl px-5 text-sm font-bold" onClick={() => setDraft(null)}>Cancel</button>
              <button type="button" disabled={busy} className="sun-key h-12 rounded-2xl px-6 text-sm font-extrabold disabled:opacity-50" onClick={() => void save(draft)}>{busy ? "Saving…" : "Save changes"}</button>
            </div>
          </div>
        ) : (
          <dl className="neu grid gap-x-8 gap-y-5 rounded-[28px] p-6 sm:grid-cols-2">
            <Fact label="School" value={profile.school} />
            <Fact label="Preparing for" value={profile.targetExams.join(", ")} />
            <Fact label="Tough subjects" value={profile.hardSubjects.join(", ")} />
            <Fact label="Hardest part" value={profile.struggles.join(", ")} />
            <Fact label="Your day" value={[profile.schoolUntil && `School ${profile.schoolUntil.toLowerCase()}`, profile.extraClasses && profile.extraClasses !== "None" ? `${profile.extraClasses} extra classes` : null, profile.homeworkLoad && `${profile.homeworkLoad.toLowerCase()} homework`].filter(Boolean).join(" · ")} />
            <Fact label="Exams feel" value={profile.examFeeling} />
          </dl>
        )}
      </section>

      <section aria-labelledby="settings-title" className="space-y-4">
        <h2 id="settings-title" className="text-lg font-extrabold">Settings</h2>
        <div className="neu divide-y divide-hairline rounded-[28px] px-6">
          <Row icon="globe" title="Dhi's language" hint="How Dhi talks in chat">
            <Segment
              options={["English", "Hinglish"]}
              value={profile?.language === "hinglish" ? "Hinglish" : "English"}
              disabled={!profile || busy}
              onPick={(value) => profile && void save({ ...profile, language: value.toLowerCase() as Profile["language"] }, `Dhi will talk in ${value}`)}
            />
          </Row>
          <Row icon="calendar" title="Daily study time" hint="Used when Dhi builds your plan">
            <Segment
              options={DAILY_MINUTES.map(minutesLabel)}
              value={profile ? minutesLabel(profile.dailyMinutes) : ""}
              disabled={!profile || busy}
              onPick={(value) => {
                const minutes = DAILY_MINUTES.find((item) => minutesLabel(item) === value) ?? 60;
                if (profile) void save({ ...profile, dailyMinutes: minutes }, "Study time saved");
              }}
            />
          </Row>
          <Row icon="spark" title="Redo the welcome chat" hint="Answer Dhi's questions again">
            <button type="button" disabled={!profile} className="neu-key h-11 rounded-xl px-4 text-sm font-bold disabled:opacity-50" onClick={() => void redoWelcome()}>Start</button>
          </Row>
          <Row icon="user" title="Account" hint={profile?.email ?? ""}>
            <button type="button" className="neu-key inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold text-danger" onClick={() => void signOut()}>
              <Icon name="logout" className="size-4" /> Sign out
            </button>
          </Row>
        </div>
      </section>
    </div>
  );
}

function Meter({ icon, label, hint, used, limit }: { icon: IconName; label: string; hint: string; used?: number; limit?: number }) {
  const left = used !== undefined && limit !== undefined ? Math.max(0, limit - used) : null;
  const percent = used !== undefined && limit ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="neu rounded-[28px] p-5">
      <div className="flex items-center gap-3">
        <span className="neu-in-sm grid size-11 place-items-center rounded-2xl text-sun-deep"><Icon name={icon} className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold">{label}</p>
          <p className="truncate text-xs font-medium text-fg-3">{hint}</p>
        </div>
        <p className="text-right text-2xl font-extrabold leading-none">{left ?? "–"}<span className="ml-1 text-sm font-semibold text-fg-3">/ {limit ?? "–"} left</span></p>
      </div>
      <div className="neu-in-sm mt-4 h-3 overflow-hidden rounded-full">
        <div className="h-full rounded-full bg-gradient-to-r from-[#ffcd57] to-[#f5a91f] transition-[width] duration-700" style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-xs font-semibold text-fg-3">{used ?? 0} used today</p>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="neu rounded-[24px] p-5">
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-fg-3">{label}</p>
      <p className="mt-2 text-[30px] font-extrabold leading-none">{value}</p>
      <p className="mt-1.5 text-sm font-medium text-fg-2">{sub}</p>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-[0.12em] text-fg-3">{label}</dt>
      <dd className="mt-1 text-[15px] font-semibold">{value || <span className="font-medium text-fg-3">Not set</span>}</dd>
    </div>
  );
}

function Row({ icon, title, hint, children }: { icon: IconName; title: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center">
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span className="neu-in-sm grid size-10 shrink-0 place-items-center rounded-xl text-fg-2"><Icon name={icon} className="size-[18px]" /></span>
        <span className="min-w-0">
          <span className="block font-bold">{title}</span>
          <span className="block truncate text-sm text-fg-3">{hint}</span>
        </span>
      </span>
      {children}
    </div>
  );
}

function Segment({ options, value, disabled, onPick }: { options: readonly string[]; value: string; disabled?: boolean; onPick: (value: string) => void }) {
  return (
    <div className="neu-in-sm inline-flex flex-wrap gap-1 rounded-2xl p-1">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          disabled={disabled}
          aria-pressed={option === value}
          onClick={() => option !== value && onPick(option)}
          className={`h-9 rounded-xl px-3.5 text-sm font-bold transition-all ${option === value ? "neu-sm text-fg" : "text-fg-3 hover:text-fg"}`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-sm font-bold text-fg-2">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} maxLength={120} className="neu-in-sm mt-2 h-12 w-full rounded-2xl px-4 text-[15px] font-semibold text-fg outline-none" />
    </label>
  );
}

function Pick({ label, options, value, onPick }: { label: string; options: readonly string[]; value: string | null; onPick: (value: string) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-bold text-fg-2">{label}</legend>
      <div className="mt-2.5 flex flex-wrap gap-2.5">
        {options.map((option) => (
          <Chip key={option} on={value === option} onClick={() => onPick(option)}>{option}</Chip>
        ))}
      </div>
    </fieldset>
  );
}

function Many({ label, options, values, onChange }: { label: string; options: readonly string[]; values: string[]; onChange: (values: string[]) => void }) {
  return (
    <fieldset>
      <legend className="text-sm font-bold text-fg-2">{label}</legend>
      <div className="mt-2.5 flex flex-wrap gap-2.5">
        {options.map((option) => (
          <Chip key={option} multi on={values.includes(option)} onClick={() => onChange(values.includes(option) ? values.filter((item) => item !== option) : [...values, option])}>{option}</Chip>
        ))}
      </div>
    </fieldset>
  );
}
