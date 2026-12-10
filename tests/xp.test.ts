/**
 * Anti-farming XP caps: dedupe, item cooldown, per-concept cap, daily cap.
 */
import { describe, expect, it } from "vitest";

import { CONCEPT_DAILY_XP_CAP, USER_DAILY_XP_CAP, awardXp, computeStreak, levelFromXp } from "@/server/quota/xp";
import { ENERGY_LIMITS, PRO_ANSWER_LIMITS, canSpend, quotaRemaining } from "@/server/quota/energy";

describe("xp caps", () => {
  const open = {
    base: 12,
    conceptXpToday: 0,
    userXpToday: 0,
    sameItemWithinCooldown: false,
    duplicateDedupe: false,
  };

  it("awards the base amount when nothing is capped", () => {
    expect(awardXp(open)).toEqual({ awarded: 12, reason: "ok" });
  });

  it("rejects a duplicate dedupe key even if the cooldown is clear", () => {
    expect(awardXp({ ...open, duplicateDedupe: true })).toEqual({ awarded: 0, reason: "duplicate" });
  });

  it("rejects the same item inside the cooldown", () => {
    expect(awardXp({ ...open, sameItemWithinCooldown: true })).toEqual({ awarded: 0, reason: "item_cooldown" });
  });

  it("truncates to the concept room and then blocks", () => {
    expect(awardXp({ ...open, conceptXpToday: CONCEPT_DAILY_XP_CAP - 5 })).toEqual({ awarded: 5, reason: "ok" });
    expect(awardXp({ ...open, conceptXpToday: CONCEPT_DAILY_XP_CAP })).toEqual({
      awarded: 0,
      reason: "concept_cap",
    });
  });

  it("truncates to the student daily room", () => {
    expect(awardXp({ ...open, userXpToday: USER_DAILY_XP_CAP - 4, conceptXpToday: 0 })).toEqual({
      awarded: 4,
      reason: "ok",
    });
    expect(awardXp({ ...open, base: 25, conceptXpToday: 0, userXpToday: USER_DAILY_XP_CAP })).toEqual({
      awarded: 0,
      reason: "daily_cap",
    });
  });

  it("levels from the published curve and counts a streak through yesterday", () => {
    expect(levelFromXp(0).level).toBe(1);
    expect(levelFromXp(79).level).toBe(1);
    expect(levelFromXp(80).level).toBe(2);
    expect(levelFromXp(180).level).toBe(3);
    expect(computeStreak(["2026-12-09", "2026-12-10"], "2026-12-10")).toBe(2);
    expect(computeStreak(["2026-12-09"], "2026-12-10")).toBe(1);
    expect(computeStreak(["2026-12-08"], "2026-12-10")).toBe(0);
  });
});

describe("energy quotas", () => {
  it("gives a free student 3 energy and 5 pro answers, and floors at zero", () => {
    expect(ENERGY_LIMITS.free).toBe(3);
    expect(PRO_ANSWER_LIMITS.free).toBe(5);
    expect(quotaRemaining(3, 1)).toBe(2);
    expect(quotaRemaining(3, 9)).toBe(0);
    expect(canSpend(3, 2, 1)).toBe(true);
    expect(canSpend(3, 3, 1)).toBe(false);
  });
});
