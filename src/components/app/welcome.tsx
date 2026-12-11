/**
 * The welcome chat (`/app/welcome`).
 *
 * Responsibility: the first thing a new student sees. Dhi asks one short
 * question at a time (name, what to call them, class, board, goal, school,
 * hard subjects, what is hard, their day, exam nerves, study time, language),
 * reacts to each answer, then gives the student their ID and a short promise
 * of how it will help. Saved once, at the end, with `PUT /api/v1/me/profile`.
 *
 * Phrasing varies per student (a random seed picks one wording per question)
 * so it feels like a conversation, not a form. The order stays logical.
 * Options come from `src/lib/student-options.ts`.
 */
"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { api, refreshShell } from "@/components/app/api";
import { DhiMark, Icon } from "@/components/app/marks";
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

type Answers = {
  fullName: string;
  callName: string;
  grade: string | null;
  board: string | null;
  targetExams: string[];
  school: string;
  hardSubjects: string[];
  struggles: string[];
  schoolUntil: string | null;
  extraClasses: string | null;
  homeworkLoad: string | null;
  examFeeling: string | null;
  dailyMinutes: number | null;
  language: "english" | "hinglish" | null;
};

type Field = keyof Answers;

type Step = {
  field: Field;
  kind: "text" | "single" | "multi";
  options?: readonly string[];
  /** Free-text extra option in a multi step ("Add another subject"). */
  allowOther?: boolean;
  optional?: boolean;
  placeholder?: string;
  ask: (a: Answers) => string[];
  /** Dhi's short reaction, said before the next question. */
  react?: (a: Answers) => string | null;
};

const EMPTY: Answers = {
  fullName: "",
  callName: "",
  grade: null,
  board: null,
  targetExams: [],
  school: "",
  hardSubjects: [],
  struggles: [],
  schoolUntil: null,
  extraClasses: null,
  homeworkLoad: null,
  examFeeling: null,
  dailyMinutes: null,
  language: null,
};

const first = (name: string) => name.trim().split(/\s+/)[0] ?? "";
const call = (a: Answers) => a.callName || first(a.fullName) || "friend";

const STEPS: Step[] = [
  {
    field: "fullName",
    kind: "text",
    placeholder: "Your name",
    ask: () => [
      "Hi, I'm Dhi, your study partner. Before we open any books, I'd love to know you a little. It takes about a minute.|What's your name?",
      "Hey there! I'm Dhi. I help you study smarter, not longer. Let's get to know each other first, it's quick.|What's your name?",
      "Namaste! I'm Dhi. Every student is different, so I'd like to know you before I start teaching.|First things first, what's your name?",
    ],
  },
  {
    field: "callName",
    kind: "text",
    placeholder: "What should Dhi call you?",
    ask: (a) => [
      `Nice to meet you, ${first(a.fullName)}! What should I call you? A nickname is fine too.`,
      `Lovely name, ${first(a.fullName)}. What do your friends call you? I'll use that.`,
      `Hi ${first(a.fullName)}! Should I call you that, or something else?`,
    ],
  },
  {
    field: "grade",
    kind: "single",
    options: GRADES,
    ask: (a) => [`Which class are you in, ${call(a)}?`, `So ${call(a)}, which class are you in right now?`, `Tell me, ${call(a)}, what class are you studying in?`],
    react: (a) => (a.grade === "Dropper" ? "A drop year takes courage. We'll make it count." : a.grade === "Class 12" || a.grade === "Class 10" ? "Board year! Big one, and we'll plan it well." : null),
  },
  {
    field: "board",
    kind: "single",
    options: BOARDS,
    ask: () => ["And which board or university?", "Which board are you in?", "Which board do you study under?"],
  },
  {
    field: "targetExams",
    kind: "multi",
    options: TARGET_EXAMS,
    ask: () => ["What are you preparing for? Pick everything that applies.", "What's the big goal? You can pick more than one.", "Which exams are on your mind this year? Choose all that fit."],
  },
  {
    field: "school",
    kind: "text",
    optional: true,
    placeholder: "School or college name",
    ask: () => ["Which school or college do you go to? You can skip this.", "What's your school called? Skip if you'd rather not say.", "Where do you study? School or college name, or just skip."],
  },
  {
    field: "hardSubjects",
    kind: "multi",
    options: SUBJECTS,
    allowOther: true,
    ask: (a) => [
      `Honest answer, ${call(a)}: which subjects feel the toughest right now? Pick as many as you like.`,
      "Which subjects give you the most trouble? Select all of them, no judging.",
      "Every student has a few subjects that feel heavy. Which ones are yours?",
    ],
    react: (a) => (a.hardSubjects.length === 0 ? "None? Great, we'll go for top marks then." : `${a.hardSubjects.slice(0, 2).join(" and ")}${a.hardSubjects.length > 2 ? " and the rest" : ""}, got it. We'll make ${a.hardSubjects.length > 1 ? "them" : "it"} feel lighter together.`),
  },
  {
    field: "struggles",
    kind: "multi",
    options: STRUGGLES,
    ask: (a) => [
      `When you sit down to study${a.hardSubjects[0] ? ` ${a.hardSubjects[0]}` : ""}, what's the hardest part?`,
      "What usually gets in the way when you study? Pick everything that sounds like you.",
      "What do you find hardest about studying? Choose all that fit.",
    ],
    react: (a) =>
      a.struggles.includes("Remembering what I read")
        ? "Remembering is a skill, not talent. I'll give you memory hooks and quick revision."
        : a.struggles.includes("Numericals and problem solving")
          ? "I'll show worked steps and let you try the next one yourself."
          : a.struggles.length > 0
            ? "That helps me a lot. I'll teach around it."
            : null,
  },
  {
    field: "schoolUntil",
    kind: "single",
    options: SCHOOL_UNTIL,
    ask: () => ["Now tell me about your day. How long is school?", "Let's talk about your day. When does school end?", "How long are you at school on a normal day?"],
  },
  {
    field: "extraClasses",
    kind: "single",
    options: EXTRA_CLASSES,
    ask: () => ["Any coaching or extra classes after that?", "Do you have tuition or coaching after school? How long?", "And extra classes, how many hours a day?"],
    react: (a) => (a.extraClasses === "3–4 hours" || a.extraClasses === "5+ hours" ? "That's a long day. I'll keep our sessions short and sharp." : null),
  },
  {
    field: "homeworkLoad",
    kind: "single",
    options: HOMEWORK,
    ask: () => ["How heavy is homework most days?", "And homework, how much do you usually get?", "How much homework lands on you on a normal day?"],
    react: (a) => (a.homeworkLoad === "Heavy" ? "That's a lot on your plate. We'll study smart so nothing piles up." : a.homeworkLoad === "Light" ? "Good, that gives us some room." : null),
  },
  {
    field: "examFeeling",
    kind: "single",
    options: EXAM_FEELINGS,
    ask: (a) => [
      `One honest question, ${call(a)}. How do you feel when you think about exams?`,
      "Between us: how do exams make you feel?",
      "When exams come closer, how do you usually feel?",
    ],
    react: (a) =>
      a.examFeeling === "Calm and ready"
        ? "Love that. Let's keep it that way."
        : a.examFeeling === "A little nervous"
          ? "A little nervous is normal. It means you care."
          : a.examFeeling
            ? "Thank you for telling me. Lots of students feel this way. We'll go one small step at a time, and you're not doing this alone. Talking to a parent or teacher helps too."
            : null,
  },
  {
    field: "dailyMinutes",
    kind: "single",
    options: DAILY_MINUTES.map(minutesLabel),
    ask: (a) => [
      `How much time can you give me on a normal day? ${a.extraClasses && a.extraClasses !== "None" ? "Even 30 minutes works." : ""}`.trim(),
      "How long can we study together each day?",
      "On a normal day, how much study time works for you?",
    ],
  },
  {
    field: "language",
    kind: "single",
    options: ["English", "Hinglish"],
    ask: () => ["Last one! How should I talk to you?", "Last question, promise. Which language feels easier?", "And finally: English, or Hinglish like a friend?"],
  },
];

const ACKS = ["Got it.", "Okay.", "Noted.", "Thanks.", "Understood."];

function display(step: Step, a: Answers): string {
  const value = a[step.field];
  if (Array.isArray(value)) return value.length > 0 ? value.join(", ") : "None";
  if (step.field === "dailyMinutes") return value ? minutesLabel(value as number) : "Skip";
  if (step.field === "language") return value === "hinglish" ? "Hinglish" : "English";
  return value ? String(value) : "Skip";
}

function hasAnswer(step: Step, a: Answers): boolean {
  const value = a[step.field];
  if (step.optional || step.kind === "multi") return true;
  if (typeof value === "string") return value.trim().length > 0;
  return value !== null;
}

type Saved = { studentCode: string; callName: string };

export function WelcomeChat() {
  const router = useRouter();
  const [seed, setSeed] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [index, setIndex] = useState(0);
  const [typing, setTyping] = useState(true);
  const [other, setOther] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void api<(Partial<Answers> & { school: string | null; dailyMinutes: number; language: Answers["language"] }) | null>("/api/v1/me/profile")
      .then((profile) => {
        if (!profile) return;
        setAnswers({
          ...EMPTY,
          ...profile,
          school: profile.school ?? "",
          targetExams: profile.targetExams ?? [],
          hardSubjects: profile.hardSubjects ?? [],
          struggles: profile.struggles ?? [],
        } as Answers);
      })
      .catch(() => undefined)
      .finally(() => setSeed(Math.floor(Math.random() * 997)));
  }, []);

  useEffect(() => {
    if (!typing) return;
    const timer = window.setTimeout(() => setTyping(false), 650);
    return () => window.clearTimeout(timer);
  }, [typing]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    if (!typing) input.current?.focus();
  }, [index, typing, saved]);

  const pick = (variants: string[], salt: number) => variants[((seed ?? 0) + salt * 7) % variants.length] ?? variants[0];
  const step = STEPS[index];
  const done = saved !== null;
  const progress = done ? 100 : Math.round((index / STEPS.length) * 100);

  const turns = useMemo(() => {
    const rows: { dhi: string[]; you?: string }[] = [];
    for (let at = 0; at <= Math.min(index, STEPS.length - 1); at += 1) {
      const lines: string[] = [];
      if (at > 0) {
        const prev = STEPS[at - 1];
        const reaction = prev.react?.(answers);
        lines.push(reaction ?? ACKS[((seed ?? 0) + at) % ACKS.length]);
      }
      lines.push(...pick(STEPS[at].ask(answers), at).split("|"));
      rows.push({ dhi: lines, you: at < index || saved ? display(STEPS[at], answers) : undefined });
    }
    return rows;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, seed, answers, saved]);

  function set<K extends Field>(field: K, value: Answers[K]) {
    setAnswers((current) => ({ ...current, [field]: value }));
  }

  function toggle(field: "targetExams" | "hardSubjects" | "struggles", value: string) {
    setAnswers((current) => {
      const list = current[field];
      let next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
      if (field === "targetExams" && value === "Not sure yet") next = list.includes(value) ? [] : ["Not sure yet"];
      else if (field === "targetExams") next = next.filter((item) => item !== "Not sure yet");
      return { ...current, [field]: next };
    });
  }

  async function next() {
    setError(null);
    if (!step || !hasAnswer(step, answers)) return;
    if (step.field === "fullName" && !answers.callName) set("callName", first(answers.fullName));
    if (index < STEPS.length - 1) {
      setOther("");
      setTyping(true);
      setIndex(index + 1);
      return;
    }
    setSaving(true);
    try {
      const profile = await api<Saved>("/api/v1/me/profile", {
        method: "PUT",
        body: JSON.stringify({
          ...answers,
          school: answers.school.trim() || null,
          dailyMinutes: answers.dailyMinutes ?? 60,
          language: answers.language ?? "english",
          finished: true,
        }),
      });
      setTyping(true);
      setSaved(profile);
      refreshShell();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function back() {
    if (index === 0 || saving) return;
    setIndex(index - 1);
  }

  if (seed === null) return <div className="min-h-screen bg-canvas" />;

  const promise = saved ? summary(answers) : [];

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="sticky top-0 z-20 bg-canvas/85 px-4 pb-3 pt-5 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex w-full max-w-xl items-center gap-3">
          <button type="button" onClick={back} disabled={index === 0 || done} aria-label="Previous question" className="neu-key grid size-10 shrink-0 place-items-center rounded-full disabled:opacity-0">
            <Icon name="back" className="size-5" />
          </button>
          <div className="neu-in-sm h-3 flex-1 overflow-hidden rounded-full" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Welcome progress">
            <div className="h-full rounded-full bg-gradient-to-r from-[#ffcd57] to-[#f5a91f] transition-[width] duration-500 ease-out" style={{ width: `${Math.max(progress, 4)}%` }} />
          </div>
          <span className="w-12 text-right text-xs font-bold text-fg-3">{done ? "Done" : `${index + 1}/${STEPS.length}`}</span>
        </div>
      </header>

      <main id="main" className="mx-auto flex w-full max-w-xl flex-1 flex-col px-4 pb-6 sm:px-6">
        <ol className="flex-1 space-y-5 pt-4" aria-live="polite">
          {turns.map((turn, at) => {
            const latest = at === turns.length - 1 && !done;
            return (
              <li key={at} className="space-y-3">
                {latest && typing ? (
                  <DhiRow>
                    <span className="flex gap-1.5 py-1" aria-label="Dhi is typing">
                      {[0, 1, 2].map((dot) => (
                        <span key={dot} className="typing-dot size-2 rounded-full bg-fg-3" style={{ animationDelay: `${dot * 150}ms` }} />
                      ))}
                    </span>
                  </DhiRow>
                ) : (
                  <DhiRow>
                    {turn.dhi.map((line, lineIndex) => (
                      <p key={lineIndex} className={lineIndex > 0 ? "mt-2" : ""}>{line}</p>
                    ))}
                  </DhiRow>
                )}
                {turn.you ? (
                  <div className="msg-in flex justify-end">
                    <p className="max-w-[80%] rounded-[22px] rounded-br-md bg-sun-soft px-4 py-3 text-[15px] font-semibold text-fg shadow-[var(--neu-raise-sm)]">{turn.you}</p>
                  </div>
                ) : null}
              </li>
            );
          })}
          {done ? (
            <li className="space-y-3">
              {typing ? null : (
                <>
                  <DhiRow>
                    <p>{answers.language === "hinglish" ? `Ho gaya, ${saved.callName}! Ab main tumhe samajhne laga hoon.` : `All set, ${saved.callName}! I feel like I know you already.`}</p>
                  </DhiRow>
                  <div className="msg-in neu rounded-[28px] p-6" style={{ animationDelay: "120ms" }}>
                    <div className="flex items-center gap-4">
                      <span className="neu-in grid size-14 place-items-center rounded-2xl text-sun-deep">
                        <Icon name="idcard" className="size-7" />
                      </span>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-fg-3">Your student ID</p>
                        <p className="mt-1 font-mono text-2xl font-bold tracking-wider">{saved.studentCode}</p>
                      </div>
                    </div>
                    <p className="mt-5 text-sm font-bold text-fg-2">Here&apos;s how I&apos;ll help you:</p>
                    <ul className="mt-3 space-y-2.5">
                      {promise.map((line) => (
                        <li key={line} className="flex gap-3 text-[15px] leading-snug text-fg">
                          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-mint text-white"><Icon name="tick" className="size-3" /></span>
                          {line}
                        </li>
                      ))}
                    </ul>
                    <button type="button" className="sun-key mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-2xl text-base font-extrabold" onClick={() => router.replace("/app")}>
                      Let&apos;s start <Icon name="arrow" className="size-5" />
                    </button>
                  </div>
                </>
              )}
            </li>
          ) : null}
        </ol>

        {!done && step && !typing ? (
          <form
            className="msg-in neu sticky bottom-4 mt-6 rounded-[28px] p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void next();
            }}
          >
            {step.kind === "text" ? (
              <div className="space-y-3">
                {step.field === "callName" && answers.fullName ? (
                  <div className="flex flex-wrap gap-2">
                    {[...new Set([first(answers.fullName), answers.fullName.trim()])].map((option) => (
                      <Chip key={option} on={answers.callName === option} onClick={() => set("callName", option)}>{option}</Chip>
                    ))}
                  </div>
                ) : null}
                <label className="sr-only" htmlFor="welcome-input">{step.placeholder}</label>
                <input
                  id="welcome-input"
                  ref={input}
                  value={String(answers[step.field] ?? "")}
                  onChange={(event) => set(step.field, event.target.value as never)}
                  placeholder={step.placeholder}
                  maxLength={step.field === "school" ? 120 : 60}
                  autoComplete={step.field === "fullName" ? "name" : "off"}
                  className="neu-in-sm h-14 w-full rounded-2xl px-5 text-[16px] font-semibold outline-none placeholder:font-medium placeholder:text-fg-3"
                />
              </div>
            ) : (
              <div className="-m-2 flex max-h-[42vh] flex-wrap gap-2.5 overflow-y-auto p-2">
                {(step.options ?? []).map((option) => {
                  const on = isOn(step, answers, option);
                  return (
                    <Chip
                      key={option}
                      on={on}
                      multi={step.kind === "multi"}
                      onClick={() => {
                        if (step.kind === "multi") toggle(step.field as "targetExams" | "hardSubjects" | "struggles", option);
                        else choose(step, option, set);
                      }}
                    >
                      {option}
                    </Chip>
                  );
                })}
                {step.allowOther
                  ? answers.hardSubjects
                      .filter((item) => !(step.options ?? []).includes(item))
                      .map((item) => (
                        <Chip key={item} on multi onClick={() => toggle("hardSubjects", item)}>{item}</Chip>
                      ))
                  : null}
                {step.allowOther ? (
                  <span className="neu-in-sm flex h-11 items-center rounded-2xl pl-4 pr-1.5 focus-within:ring-2 focus-within:ring-sun">
                    <label htmlFor="welcome-other" className="sr-only">Add another subject</label>
                    <input
                      id="welcome-other"
                      value={other}
                      onChange={(event) => setOther(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && other.trim()) {
                          event.preventDefault();
                          toggle("hardSubjects", other.trim().slice(0, 40));
                          setOther("");
                        }
                      }}
                      placeholder="Other subject"
                      className="w-32 bg-transparent text-sm font-semibold outline-none placeholder:text-fg-3"
                    />
                    <button
                      type="button"
                      aria-label="Add subject"
                      disabled={!other.trim()}
                      className="grid size-8 place-items-center rounded-xl text-fg-2 disabled:opacity-40"
                      onClick={() => {
                        toggle("hardSubjects", other.trim().slice(0, 40));
                        setOther("");
                      }}
                    >
                      <Icon name="plus" className="size-4" />
                    </button>
                  </span>
                ) : null}
              </div>
            )}
            {error ? <p className="mt-3 rounded-2xl bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger">{error}</p> : null}
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-fg-3">{step.kind === "multi" ? "Pick as many as you like" : step.optional ? "Optional" : " "}</span>
              <button
                type="submit"
                disabled={!hasAnswer(step, answers) || saving}
                className="sun-key inline-flex h-12 items-center gap-2 rounded-2xl px-6 text-[15px] font-extrabold disabled:pointer-events-none disabled:opacity-45"
              >
                {saving ? "Saving…" : index === STEPS.length - 1 ? "Finish" : step.optional && !String(answers[step.field] ?? "").trim() ? "Skip" : "Next"}
                <Icon name="arrow" className="size-4" />
              </button>
            </div>
          </form>
        ) : null}
        <div ref={bottom} className="h-px" />
      </main>
    </div>
  );
}

function isOn(step: Step, a: Answers, option: string): boolean {
  const value = a[step.field];
  if (Array.isArray(value)) return value.includes(option);
  if (step.field === "dailyMinutes") return value !== null && minutesLabel(value as number) === option;
  if (step.field === "language") return value === option.toLowerCase();
  return value === option;
}

function choose(step: Step, option: string, set: <K extends Field>(field: K, value: Answers[K]) => void) {
  if (step.field === "dailyMinutes") {
    const minutes = DAILY_MINUTES.find((item) => minutesLabel(item) === option) ?? 60;
    set("dailyMinutes", minutes);
  } else if (step.field === "language") {
    set("language", option.toLowerCase() as Answers["language"]);
  } else {
    set(step.field, option as never);
  }
}

/** The three or four promises on the last card, built from the answers. */
function summary(a: Answers): string[] {
  const lines: string[] = [];
  if (a.hardSubjects.length > 0) lines.push(`Start with ${a.hardSubjects.slice(0, 2).join(" and ")}, one small topic at a time.`);
  else lines.push("Push your strong subjects towards full marks.");
  if (a.struggles.includes("Remembering what I read")) lines.push("Memory hooks and quick flashcards so things stick.");
  else if (a.struggles.includes("Numericals and problem solving")) lines.push("Worked steps first, then you try the next one.");
  else if (a.struggles.includes("Understanding concepts")) lines.push("Everyday examples before the textbook words.");
  else lines.push("Short checks so you know what you really know.");
  lines.push(`A daily plan that fits ${minutesLabel(a.dailyMinutes ?? 60)}${a.extraClasses && a.extraClasses !== "None" ? ", around your classes" : ""}.`);
  if (a.examFeeling === "Quite stressed" || a.examFeeling === "Really scared") lines.push("Small wins every day, so exams feel less scary.");
  return lines;
}

function DhiRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="msg-in flex items-end gap-3">
      <span className="neu-sm grid size-10 shrink-0 place-items-center rounded-2xl">
        <DhiMark className="size-7" />
      </span>
      <div className="neu-sm max-w-[85%] rounded-[22px] rounded-bl-md px-4 py-3 text-[15px] leading-relaxed text-fg">{children}</div>
    </div>
  );
}

export function Chip({ on, multi, onClick, children }: { on: boolean; multi?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`neu-key inline-flex h-11 items-center gap-2 rounded-2xl px-4 text-sm font-bold ${on ? "text-fg" : "text-fg-2"}`}
    >
      {multi ? (
        <span className={`grid size-[18px] place-items-center rounded-md transition-colors ${on ? "bg-sun text-fg" : "neu-in-sm"}`}>
          {on ? <Icon name="tick" className="size-3" /> : null}
        </span>
      ) : on ? (
        <span className="size-2 rounded-full bg-sun-deep" />
      ) : null}
      {children}
    </button>
  );
}
