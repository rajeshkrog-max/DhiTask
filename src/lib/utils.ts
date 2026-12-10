/**
 * Tiny className joiner used by UI primitives.
 *
 * Kept dependency-free on purpose. Pass non-conflicting Tailwind classes
 * (do not expect later classes to override earlier ones).
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
