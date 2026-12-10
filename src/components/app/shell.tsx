/**
 * Workspace chrome.
 *
 * Responsibility: sidebar (desktop), bottom nav (mobile), and the header
 * with energy, streak, upload, and share. Focus routes (placement check and
 * the flashcard viewer) hide the nav so the task fills the screen.
 *
 * Input: the page. Output: the signed-in frame. Data comes from `GET /api/v1/me`.
 */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { api } from "@/components/app/api";
import { Avatar, DhiMark } from "@/components/app/marks";
import { SourceProvider } from "@/components/app/source";

type Me = {
  user: { name: string; tier: string };
  energy: { remaining: number };
  streak: number;
  level: number;
};

const NAV = [
  { href: "/app", label: "Dhi", short: "Dhi", icon: "✦" },
  { href: "/app/courses", label: "Courses", short: "Courses", icon: "▤" },
  { href: "/app/plans", label: "Study plans", short: "Plans", icon: "☰" },
  { href: "/app/exams", label: "Practice exams", short: "Exams", icon: "✎" },
  { href: "/app/videos", label: "Videos", short: "Videos", icon: "▶" },
  { href: "/app/leaderboard", label: "Leaderboard", short: "League", icon: "🏆" },
];

function active(pathname: string, href: string) {
  if (href === "/app") return pathname === "/app";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const focus = /\/probe$/.test(pathname) || pathname.startsWith("/app/artifacts/");
  const [me, setMe] = useState<Me | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void api<Me>("/api/v1/me")
        .then((row) => {
          if (!cancelled) setMe(row);
        })
        .catch(() => undefined);
    };
    load();
    window.addEventListener("dhirise:refresh", load);
    return () => {
      cancelled = true;
      window.removeEventListener("dhirise:refresh", load);
    };
  }, [pathname]);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setToast(detail);
      window.setTimeout(() => setToast(null), 3200);
    };
    window.addEventListener("dhirise:toast", onToast);
    return () => window.removeEventListener("dhirise:toast", onToast);
  }, []);

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: "DHIRISE", url });
      else await navigator.clipboard.writeText(url);
      window.dispatchEvent(new CustomEvent("dhirise:toast", { detail: "Link copied" }));
    } catch {
      /* dismissed share sheet */
    }
  }

  return (
    <SourceProvider>
      <div className="flex min-h-screen overflow-x-hidden bg-[#121212] text-white">
        {focus ? null : (
          <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 flex-col border-r border-white/8 bg-[#161616] px-3 py-4 lg:flex">
            <Link href="/" className="px-2 text-lg font-extrabold tracking-tight">
              DHIRISE
            </Link>
            <nav className="mt-6 flex flex-1 flex-col gap-1" aria-label="Workspace">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold ${active(pathname, item.href) ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5"}`}
                >
                  <span className="w-5 text-center" aria-hidden>
                    {item.icon}
                  </span>
                  {item.label}
                </Link>
              ))}
            </nav>
            <Link href="/#pricing" className="mb-3 flex items-center justify-between rounded-xl px-3 py-2 text-sm font-bold text-white/80 hover:bg-white/5">
              Upgrade to <span className="rounded-md bg-[#f5c518] px-1.5 py-0.5 text-[10px] font-extrabold text-black">PRO</span>
            </Link>
            <div className="flex items-center gap-2 px-2 py-2">
              <Avatar name={me?.user.name ?? "R"} className="size-9 text-sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">{me?.user.name ?? "Student"}</p>
                <p className="text-xs capitalize text-white/50">{me?.user.tier ?? "free"}</p>
              </div>
            </div>
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {focus ? null : (
            <header className="sticky top-0 z-30 flex h-14 items-center justify-end gap-2 border-b border-white/8 bg-[#121212]/95 px-3 backdrop-blur sm:px-5">
              <span className="mr-auto flex items-center gap-2 lg:hidden">
                <DhiMark className="size-8" />
                <span className="text-sm font-extrabold">DHIRISE</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#2a2414] px-2.5 py-1 text-sm font-extrabold text-[#f5c518]" title="Energy left today">
                ⚡{me?.energy.remaining ?? "·"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#2a1c16] px-2.5 py-1 text-sm font-extrabold text-[#ff8a4a]" title="Day streak">
                🔥{me?.streak ?? "·"}
              </span>
              <Link href="/app/upload" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-bold hover:bg-white/15">
                <span aria-hidden>↑</span>
                <span className="hidden sm:inline">Upload</span>
              </Link>
              <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-bold hover:bg-white/15" onClick={() => void share()}>
                <span aria-hidden>↗</span>
                <span className="hidden sm:inline">Share</span>
              </button>
            </header>
          )}
          <main id="main" className={`min-w-0 flex-1 ${focus ? "" : "pb-20 lg:pb-6"}`}>
            {children}
          </main>
        </div>
        {focus ? null : (
          <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 border-t border-white/10 bg-[#161616] px-1 py-1.5 lg:hidden" aria-label="Workspace">
            {NAV.map((item) => (
              <Link key={item.href} href={item.href} className={`flex min-w-0 flex-col items-center gap-0.5 px-0.5 py-1 text-[10px] font-bold ${active(pathname, item.href) ? "text-[#f5c518]" : "text-white/55"}`}>
                <span aria-hidden>{item.icon}</span>
                <span className="truncate">{item.short}</span>
              </Link>
            ))}
          </nav>
        )}
        {toast ? (
          <div role="status" className="fixed bottom-20 left-1/2 z-[80] -translate-x-1/2 rounded-full bg-[#f5c518] px-4 py-2 text-sm font-extrabold text-black shadow-lg lg:bottom-6">
            {toast}
          </div>
        ) : null}
      </div>
    </SourceProvider>
  );
}
