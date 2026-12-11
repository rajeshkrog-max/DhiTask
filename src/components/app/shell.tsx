/**
 * Workspace chrome.
 *
 * Responsibility: sidebar (desktop), bottom nav (mobile), and the header
 * with streak, energy and the profile button. Focus routes (welcome chat,
 * placement check, learn session, flashcard viewer) hide the nav so the task
 * fills the screen. A student who has not finished the welcome chat is sent
 * to `/app/welcome` first (docs/decisions/0005-welcome-and-student-profile.md).
 *
 * Input: the page. Output: the signed-in frame. Data comes from `GET /api/v1/me`.
 */
"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { api } from "@/components/app/api";
import { Avatar, DhiMark, Icon, type IconName } from "@/components/app/marks";
import { SourceProvider } from "@/components/app/source";

type Me = {
  user: { name: string; tier: string; callName: string | null; studentCode: string | null };
  onboarded: boolean;
  energy: { remaining: number };
  streak: number;
  level: number;
};

const NAV: { href: string; label: string; short: string; icon: IconName }[] = [
  { href: "/app", label: "Home", short: "Home", icon: "home" },
  { href: "/app/subjects", label: "My subjects", short: "Subjects", icon: "book" },
  { href: "/app/calendar", label: "My calendar", short: "Calendar", icon: "calendar" },
  { href: "/app/notes", label: "Prepared notes", short: "Notes", icon: "page" },
  { href: "/app/dhi", label: "Talk to Dhi", short: "Dhi", icon: "chat" },
];

function active(pathname: string, href: string) {
  if (href === "/app") return pathname === "/app";
  if (href === "/app/subjects" && pathname.startsWith("/app/courses/")) return true;
  if (href === "/app/calendar" && pathname.startsWith("/app/plan/")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const welcome = pathname === "/app/welcome";
  const focus = welcome || pathname === "/app/plan/start" || /\/probe$/.test(pathname) || /\/session\//.test(pathname) || pathname.startsWith("/app/artifacts/");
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

  const needsWelcome = me !== null && !me.onboarded && !welcome;
  useEffect(() => {
    if (needsWelcome) router.replace("/app/welcome");
  }, [needsWelcome, router]);

  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setToast(detail);
      window.setTimeout(() => setToast(null), 3200);
    };
    window.addEventListener("dhirise:toast", onToast);
    return () => window.removeEventListener("dhirise:toast", onToast);
  }, []);


  const shown = me?.user.callName ?? me?.user.name ?? "Student";
  const waiting = me === null || needsWelcome;

  return (
    <SourceProvider>
      <div className="flex min-h-screen overflow-x-clip bg-canvas text-fg">
        {focus ? null : (
          <aside className="sticky top-0 hidden h-screen w-[256px] shrink-0 flex-col px-5 py-7 lg:flex">
            <Link href="/app" className="flex items-center gap-3 px-2">
              <span className="neu-sm grid size-11 place-items-center rounded-2xl">
                <DhiMark className="size-8" />
              </span>
              <span className="text-[19px] font-extrabold tracking-tight">DHIRISE</span>
            </Link>
            <nav className="mt-9 flex flex-1 flex-col gap-2.5" aria-label="Workspace">
              {NAV.map((item) => {
                const on = active(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={on ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-bold transition-[color,box-shadow] ${on ? "neu-in-sm text-fg" : "text-fg-3 hover:text-fg"}`}
                  >
                    <span className={`grid size-8 place-items-center rounded-xl ${on ? "bg-sun text-fg" : ""}`}>
                      <Icon name={item.icon} className="size-[18px]" />
                    </span>
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            {me?.user.tier === "free" ? (
              <Link href="/#pricing" className="neu-sm mb-5 flex flex-col gap-1 rounded-2xl p-4 transition-transform hover:-translate-y-0.5">
                <span className="text-sm font-extrabold">Go Pro · ₹499/mo</span>
                <span className="text-[13px] leading-snug text-fg-2">30 energy a day and smarter answers from Dhi.</span>
              </Link>
            ) : null}
            <Link
              href="/app/profile"
              aria-current={active(pathname, "/app/profile") ? "page" : undefined}
              className="neu-key flex items-center gap-3 rounded-2xl px-3 py-2.5"
            >
              <Avatar name={shown} className="size-10 text-sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-extrabold">{shown}</span>
                <span className="block truncate text-xs font-semibold text-fg-3">{me?.user.studentCode ? `ID ${me.user.studentCode}` : `Level ${me?.level ?? 1}`}</span>
              </span>
              <Icon name="more" className="size-4 shrink-0 text-fg-3" />
            </Link>
          </aside>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          {focus ? null : (
            <header className="sticky top-0 z-30 flex h-[72px] items-center justify-end gap-3 bg-canvas/80 px-4 backdrop-blur-md sm:px-8">
              <Link href="/app" className="mr-auto flex items-center gap-2 lg:hidden">
                <DhiMark className="size-8" />
                <span className="text-base font-extrabold tracking-tight">DHIRISE</span>
              </Link>
              <span className="neu-sm inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-extrabold" title="Day streak">
                <Icon name="flame" className="size-4 text-[#ff7a1a]" />
                {me?.streak ?? "·"}
                <span className="hidden font-semibold text-fg-3 sm:inline">day{me?.streak === 1 ? "" : "s"}</span>
              </span>
              <span className="neu-sm inline-flex h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-extrabold" title="Energy left today">
                <Icon name="bolt" className="size-4 text-[#f2a900]" />
                {me?.energy.remaining ?? "·"}
                <span className="hidden font-semibold text-fg-3 sm:inline">energy</span>
              </span>
              <Link href="/app/profile" aria-label="Profile and settings" className="neu-key grid size-10 place-items-center rounded-full lg:hidden">
                <Avatar name={shown} className="size-8 text-xs" />
              </Link>
            </header>
          )}
          <main id="main" className={`min-w-0 flex-1 ${focus ? "" : "pb-28 lg:pb-10"}`}>
            {waiting && !welcome ? (
              <div className="grid min-h-[60vh] place-items-center" aria-busy="true">
                <span className="neu grid size-16 animate-pulse place-items-center rounded-3xl">
                  <DhiMark className="size-10" />
                </span>
              </div>
            ) : (
              children
            )}
          </main>
        </div>
        {focus ? null : (
          <nav className="neu fixed inset-x-3 bottom-3 z-30 grid grid-cols-5 gap-1 rounded-3xl px-1.5 py-1.5 lg:hidden" aria-label="Workspace">
            {NAV.map((item) => {
              const on = active(pathname, item.href);
              return (
                <Link key={item.href} href={item.href} aria-current={on ? "page" : undefined} className={`flex min-w-0 flex-col items-center gap-0.5 rounded-2xl px-0.5 py-1.5 text-[11px] font-bold ${on ? "neu-in-sm text-fg" : "text-fg-3"}`}>
                  <Icon name={item.icon} className={`size-5 ${on ? "text-sun-deep" : ""}`} />
                  <span className="truncate">{item.short}</span>
                </Link>
              );
            })}
          </nav>
        )}
        {toast ? (
          <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] flex justify-center lg:bottom-8">
            <div role="status" className="rise-in rounded-full bg-fg px-5 py-2.5 text-sm font-bold text-white shadow-xl">
              {toast}
            </div>
          </div>
        ) : null}
      </div>
    </SourceProvider>
  );
}
