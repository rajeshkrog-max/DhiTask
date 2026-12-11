/**
 * Weekly Bronze league and the free video preview.
 *
 * The signed-in row uses live XP, level, and streak. Rivals are seed rows.
 * Top 3 are the promotion zone ("Moving up"). The countdown is the next
 * Monday 00:00 Asia/Kolkata.
 *
 * Videos: one free preview a month on the free tier. Watching marks the
 * grant; there is no generated video file in this milestone.
 */
import "server-only";

import { randomUUID } from "node:crypto";

import { getRepository } from "@/db";
import { kolkataDateFromInstant, monthKey, nextLeagueReset } from "@/lib/dates";
import { VIDEO_LIMITS, quotaRemaining } from "@/server/quota/energy";
import { computeStreak, levelFromXp } from "@/server/quota/xp";
import { fail, type ServiceResult } from "@/server/http";

export async function getLeaderboard(userId: string): Promise<ServiceResult<LeaderboardDTO>> {
  const repo = await getRepository();
  const user = await repo.getUser(userId);
  if (!user) return fail("unauthorized", "Sign in to see the league.", 401);
  const xpEvents = await repo.listXp(userId);
  const total = xpEvents.reduce((sum, event) => sum + event.amount, 0);
  const days = [...new Set(xpEvents.filter((event) => event.amount > 0).map((event) => kolkataDateFromInstant(event.createdAt)))];
  const rivals = await repo.listRivals();
  const rows = [
    ...rivals.map((rival) => ({
      id: rival.id,
      name: rival.displayName,
      xp: rival.xp,
      streak: rival.streak,
      level: levelFromXp(rival.xp).level,
      you: false,
    })),
    {
      id: user.id,
      name: user.name,
      xp: total,
      streak: computeStreak(days, kolkataDateFromInstant(new Date().toISOString())),
      level: levelFromXp(total).level,
      you: true,
    },
  ].sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));

  const reset = nextLeagueReset();
  return {
    ok: true,
    data: {
      league: "Bronze",
      resetLabel: reset.label,
      rows: rows.map((row, index) => ({ ...row, rank: index + 1, promotion: index < 3 })),
    },
  };
}

export async function getVideos(userId: string): Promise<ServiceResult<VideoDTO>> {
  const repo = await getRepository();
  const user = await repo.getUser(userId);
  if (!user) return fail("unauthorized", "Sign in to see videos.", 401);
  const key = monthKey();
  const grant = await repo.getVideoGrant(userId, key);
  const limit = VIDEO_LIMITS[user.tier];
  const used = grant?.used ?? 0;
  return {
    ok: true,
    data: {
      title: "Cellular respiration, in one sitting",
      remaining: quotaRemaining(limit, used),
      limit,
      month: key,
      preview:
        "Glycolysis in the cytoplasm, the link reaction and Krebs cycle in the mitochondrial matrix, then the electron transport system where oxygen is the final acceptor. Most of the ATP is made by ATP synthase.",
    },
  };
}

export async function watchVideoPreview(userId: string): Promise<ServiceResult<VideoDTO>> {
  const current = await getVideos(userId);
  if (!current.ok) return current;
  if (current.data.remaining <= 0) return fail("energy_exceeded", "This month's free video is used. It refills on the 1st.", 429);
  const repo = await getRepository();
  const key = monthKey();
  const grant = await repo.getVideoGrant(userId, key);
  await repo.upsertVideoGrant({
    id: grant?.id ?? randomUUID(),
    userId,
    monthKey: key,
    used: (grant?.used ?? 0) + 1,
  });
  return getVideos(userId);
}

export type LeaderboardDTO = {
  league: "Bronze";
  resetLabel: string;
  rows: { id: string; name: string; xp: number; streak: number; level: number; you: boolean; rank: number; promotion: boolean }[];
};

export type VideoDTO = {
  title: string;
  remaining: number;
  limit: number;
  month: string;
  preview: string;
};
