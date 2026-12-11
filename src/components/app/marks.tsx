/**
 * Small shared visuals for the student workspace: the Dhi mascot, the
 * mastery ring, avatars and a stroke icon set (no emoji in the chrome).
 */
"use client";

import type { SVGProps } from "react";

/** Mastery ring. Green when strong, amber while learning, clay when untouched. */
export function SolidRing({ value, size = 56 }: { value: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  const stroke = size < 48 ? 5 : 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const color = clamped >= 80 ? "var(--color-mint)" : clamped > 0 ? "#f2a900" : "var(--color-hairline-strong)";
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-chip)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(clamped / 100) * circumference} ${circumference}`}
          className="transition-[stroke-dasharray] duration-700 ease-out"
        />
      </svg>
      <span
        className={`absolute font-black leading-none ${clamped === 0 ? "text-clay" : "text-fg"}`}
        style={{ fontSize: size < 48 ? 11 : size > 90 ? 22 : 13 }}
      >
        {clamped}%
      </span>
    </span>
  );
}

export function Avatar({ name, className = "" }: { name: string; className?: string }) {
  const letter = name.trim().charAt(0).toUpperCase() || "D";
  return (
    <span className={`grid place-items-center rounded-full bg-indigo font-black text-white ${className}`} aria-hidden>
      {letter}
    </span>
  );
}

/** Dhi, the tutor: a friendly sun-yellow face. */
export function DhiMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden>
      <rect width="36" height="36" rx="11" fill="#ffc23d" />
      <circle cx="13" cy="16" r="2.2" fill="#1e1f33" />
      <circle cx="23" cy="16" r="2.2" fill="#1e1f33" />
      <circle cx="9.5" cy="20.5" r="1.8" fill="#ff9e7a" opacity="0.75" />
      <circle cx="26.5" cy="20.5" r="1.8" fill="#ff9e7a" opacity="0.75" />
      <path d="M12.5 22c3 3 8 3 11 0" stroke="#1e1f33" strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

const PATHS = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5",
  calendar: "M3 7a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM8 2v4M16 2v4M3 10h18",
  check: "M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9",
  play: "M8 5.5v13l11-6.5z",
  trophy: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3",
  upload: "M12 16V4M6 10l6-6 6 6M4 20h16",
  share: "M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13",
  back: "M15 6l-6 6 6 6",
  arrow: "M5 12h14M13 6l6 6-6 6",
  send: "M12 19V5M5 12l7-7 7 7",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  spark: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6",
  page: "M7 3h7l5 5v13H7zM14 3v5h5",
  close: "M6 6l12 12M18 6L6 18",
  tick: "M5 12l5 5 9-10",
  plus: "M12 5v14M5 12h14",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  flame: "M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4 1-6 1-9z",
  cards: "M8 4h11a1 1 0 0 1 1 1v11M4 8h11a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z",
  quiz: "M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4.5M12 18h.01M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z",
  guide: "M4 4h16v16H4zM8 8h8M8 12h8M8 16h5",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  logout: "M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3",
  video: "M3 7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM17 10l4-2.5v9L17 14",
  chat: "M4 5h16v11H9l-5 4z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  pencil: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  idcard: "M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5.5 16a3.5 3.5 0 0 1 7 0M15 9h3M15 13h3",
  globe: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20",
} as const;

export type IconName = keyof typeof PATHS;

const FILLED: IconName[] = ["play", "bolt", "flame"];

export function Icon({ name, className = "size-5", ...rest }: { name: IconName; className?: string } & SVGProps<SVGSVGElement>) {
  const filled = FILLED.includes(name);
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? "none" : "currentColor"}
      strokeWidth={name === "more" ? 3.2 : 2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
