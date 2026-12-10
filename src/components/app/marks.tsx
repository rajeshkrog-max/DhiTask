/**
 * Small mastery visuals shared by the course map and the league.
 *
 * Input: a 0–100 solid percent, or a display name. Output: a ring or avatar.
 * No data access.
 */
"use client";

export function SolidRing({ value, size = 56 }: { value: number; size?: number }) {
  const color = value >= 80 ? "#3ddc84" : value > 0 ? "#f5c518" : "#3a3a3a";
  const ring = size < 48 ? 4 : 5;
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(${color} ${Math.max(0, Math.min(100, value)) * 3.6}deg, #2c2c2c 0deg)`,
      }}
      aria-hidden
    >
      <div
        className="grid place-items-center rounded-full bg-[#1a1a1a] font-extrabold leading-none text-white"
        style={{ width: size - ring * 2, height: size - ring * 2, fontSize: size < 48 ? 10 : 12 }}
      >
        {value}%
      </div>
    </div>
  );
}

export function Avatar({ name, className = "" }: { name: string; className?: string }) {
  const letter = name.trim().charAt(0).toUpperCase() || "D";
  return (
    <span className={`grid place-items-center rounded-full bg-[#f5c518] font-extrabold text-black ${className}`} aria-hidden>
      {letter}
    </span>
  );
}

export function DhiMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <rect width="64" height="64" rx="18" fill="#f5c518" />
      <ellipse cx="32" cy="36" rx="16" ry="14" fill="#f3b000" />
      <circle cx="24" cy="20" r="7" fill="#f5c518" />
      <circle cx="40" cy="20" r="7" fill="#f5c518" />
      <circle cx="26" cy="34" r="2.2" fill="#1a1a1a" />
      <circle cx="38" cy="34" r="2.2" fill="#1a1a1a" />
      <path d="M28 42c2 2.4 6 2.4 8 0" fill="none" stroke="#1a1a1a" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="22" cy="39" rx="3" ry="1.6" fill="#e07a4a" opacity="0.7" />
      <ellipse cx="42" cy="39" rx="3" ry="1.6" fill="#e07a4a" opacity="0.7" />
    </svg>
  );
}
