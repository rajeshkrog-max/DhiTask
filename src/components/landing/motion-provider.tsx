/**
 * Turns on Framer Motion's built-in reduced-motion support for the tree.
 * Visitors who ask the OS for less motion get instant state changes.
 */
"use client";

import { MotionConfig } from "framer-motion";
import type { ReactNode } from "react";

export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
