/**
 * Level curve shared by the server (XP awards) and the UI (progress ring).
 * Level 1 needs 80 XP; each level after needs 20 more than the last.
 */
export function levelFromXp(xp: number): { level: number; intoLevel: number; need: number } {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let need = 80;
  while (remaining >= need) {
    remaining -= need;
    level += 1;
    need += 20;
  }
  return { level, intoLevel: remaining, need };
}
