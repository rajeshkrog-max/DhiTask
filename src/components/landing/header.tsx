/**
 * Sticky warm bar. Transparent over the marigold hero, cream glass once
 * the page scrolls or the mobile menu is open. Navigation anchors match
 * the section ids on the home page.
 */
"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

import { Container } from "@/components/ui/container";
import { CloseIcon, MenuIcon } from "@/components/landing/icons";
import { Logo } from "@/components/landing/logo";
import { navLinks } from "@/lib/landing-content";
import { cn } from "@/lib/utils";

export function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const solid = scrolled || open;

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-colors duration-300",
        solid ? "border-b border-ink/10 bg-[#f9f7ec]/92 backdrop-blur-xl" : "border-b border-transparent bg-transparent",
      )}
    >
      <Container className="flex h-[72px] items-center gap-3 xl:grid xl:grid-cols-[1fr_auto_1fr] xl:gap-6">
        <a href="#top" className="shrink-0 justify-self-start rounded-full" aria-label="DHIRISE home">
          <Logo />
        </a>

        <nav className="hidden items-center justify-self-center gap-7 xl:flex" aria-label="Primary">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[15px] font-extrabold text-ink/80 transition-colors hover:text-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center justify-self-end gap-2 xl:ml-0">
          <a
            href="#pricing"
            className="press inline-flex h-10 items-center rounded-full bg-ink px-3.5 text-sm font-extrabold text-cream transition-colors hover:bg-[#2a2a30] sm:px-4"
          >
            Start Free
          </a>
          <button
            type="button"
            className="press grid size-11 place-items-center rounded-full bg-ink text-cream xl:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <CloseIcon className="size-5" /> : <MenuIcon className="size-5" />}
          </button>
        </div>
      </Container>

      <AnimatePresence>
        {open ? (
          <motion.button
            type="button"
            aria-label="Close menu"
            className="fixed inset-0 top-[72px] z-40 bg-ink/25 xl:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {open ? (
          <motion.div
            id="mobile-nav"
            className="absolute inset-x-0 top-full border-b border-line bg-cream px-5 py-4 shadow-[0_24px_40px_-28px_rgba(24,24,27,0.45)] xl:hidden"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22 }}
          >
            <nav className="mx-auto flex w-full max-w-6xl flex-col" aria-label="Mobile">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  className="flex h-12 items-center rounded-xl px-2 text-base font-extrabold text-ink"
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </a>
              ))}
              <a
                href="#pricing"
                className="mt-2 flex h-12 items-center justify-center rounded-full bg-ink text-[15px] font-extrabold text-cream"
                onClick={() => setOpen(false)}
              >
                Start Free
              </a>
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
