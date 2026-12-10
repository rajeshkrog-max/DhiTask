/**
 * Pill button used by the header, hero, pricing, and closing band.
 * Renders an anchor when `href` is set, otherwise a `<button>`.
 */
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-ink text-cream hover:bg-[#2a2a30]",
  secondary: "border border-ink/15 bg-white/80 text-ink hover:bg-white",
  forest: "bg-forest text-cream hover:bg-forest-mid",
  cream: "bg-cream text-ink hover:bg-white",
} as const;

type Variant = keyof typeof variants;

const base =
  "press inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-[15px] font-extrabold tracking-tight transition-colors duration-200";

type Common = {
  variant?: Variant;
  className?: string;
  children: ReactNode;
};

type AsButton = Common & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type AsLink = Common & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

type LinkRest = Omit<AsLink, "variant" | "className" | "children">;
type ButtonRest = Omit<AsButton, "variant" | "className" | "children">;

export function Button({ variant = "primary", className, children, ...rest }: AsButton | AsLink) {
  const classes = cn(base, variants[variant], className);

  if ("href" in rest && typeof rest.href === "string") {
    return (
      <a className={classes} {...(rest as LinkRest)}>
        {children}
      </a>
    );
  }

  const buttonRest = rest as ButtonRest;
  return (
    <button type={buttonRest.type ?? "button"} className={classes} {...buttonRest}>
      {children}
    </button>
  );
}
