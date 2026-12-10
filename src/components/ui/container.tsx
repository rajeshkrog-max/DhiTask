/**
 * Page column. Header, hero, and sections share this width and padding
 * so the logo, headlines, and cards sit on one vertical grid.
 */
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Container({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 sm:px-8", className)}>{children}</div>;
}
