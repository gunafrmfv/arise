// Daily activity log, grace days, and XP decay reconciliation (§4.4, §4.6, §4.7).
// reconcileDays() runs on app load and back-fills any missed days.

import { prisma } from "@/lib/db";
import { applyPenalty } from "./xp";
import { DEFAULT_GRACE_DAYS } from "./constants";

export function todayStr(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export async function getGraceDaysPerMonth(): Promise<number> {
  const s = await prisma.setting.findUnique({ where: { key: "grace_days_per_month" } });
  const n = s ? parseInt(s.value, 10) : DEFAULT_GRACE_DAYS;
  return Math.min(10, Math.max(5, isNaN(n) ? DEFAULT_GRACE_DAYS : n));
}

/** Mark today active. Call from any qualifying action (§4.4). */
export async function markActiveToday(reason: string) {
  const date = todayStr();
  await prisma.dailyLog.upsert({
    where: { date },
    update: { active: true, reason },
    create: { date, active: true, reason },
  });
}

/**
 * Reconcile every day between the first log (or player creation) and yesterday.
 * Inactive days consume grace; once monthly grace is exhausted, XP decays.
 * Days inside an active Gate are always active (§4.6).
 */
export async function reconcileDays() {
  const player = await prisma.player.findFirst();
  if (!player) return;

  const graceQuota = await getGraceDaysPerMonth();
  const start = todayStr(player.createdAt);
  const today = todayStr();
  if (start >= today) return;

  const logs = await prisma.dailyLog.findMany();
  const byDate = new Map(logs.map((l) => [l.date, l]));

  const gates = await prisma.gate.findMany({
    where: { status: { in: ["OPEN", "IN_PROGRESS", "CLEARED", "ABANDONED"] } },
  });

  // Walk day by day from start to yesterday
  const cursor = new Date(start + "T12:00:00");
  const end = new Date(today + "T12:00:00");
  // Track grace consumption per calendar month
  const graceUsed = new Map<string, number>();
  for (const l of logs) {
    if (l.graceConsumed) {
      const month = l.date.slice(0, 7);
      graceUsed.set(month, (graceUsed.get(month) ?? 0) + 1);
    }
  }

  while (cursor < end) {
    const date = todayStr(cursor);
    cursor.setDate(cursor.getDate() + 1);
    const existing = byDate.get(date);
    if (existing && (existing.active || existing.graceConsumed || existing.penaltyXp > 0)) continue;

    // Gate days count as active
    const dayStart = new Date(date + "T00:00:00");
    const inGate = gates.some((g) => {
      if (g.createdAt > dayStart) return false;
      if (g.status === "IN_PROGRESS" || g.status === "OPEN") return true;
      return g.clearedAt ? g.clearedAt >= dayStart : false;
    });
    if (inGate) {
      await prisma.dailyLog.upsert({
        where: { date },
        update: { active: true, reason: "Gate day" },
        create: { date, active: true, reason: "Gate day" },
      });
      continue;
    }

    const month = date.slice(0, 7);
    const used = graceUsed.get(month) ?? 0;
    if (used < graceQuota) {
      graceUsed.set(month, used + 1);
      await prisma.dailyLog.upsert({
        where: { date },
        update: { graceConsumed: true, reason: "Grace day consumed" },
        create: { date, graceConsumed: true, reason: "Grace day consumed" },
      });
    } else {
      const applied = await applyPenalty(`Inactive day ${date}`);
      await prisma.dailyLog.upsert({
        where: { date },
        update: { penaltyXp: applied, reason: "SYSTEM PENALTY — inactive" },
        create: { date, penaltyXp: applied, reason: "SYSTEM PENALTY — inactive" },
      });
      await prisma.systemNotification.create({
        data: {
          kind: "PENALTY",
          title: "SYSTEM PENALTY",
          body: `Inactivity on ${date}. ${applied} XP deducted.`,
        },
      });
    }
  }
}

export async function getGraceStatus() {
  const quota = await getGraceDaysPerMonth();
  const month = todayStr().slice(0, 7);
  const used = await prisma.dailyLog.count({
    where: { date: { startsWith: month }, graceConsumed: true },
  });
  return { used, quota, remaining: Math.max(0, quota - used) };
}

/** Streak = consecutive active days ending today or yesterday; grace days pause without breaking (§4.7). */
export async function getStreak(): Promise<number> {
  const logs = await prisma.dailyLog.findMany({ orderBy: { date: "desc" } });
  const byDate = new Map(logs.map((l) => [l.date, l]));
  let streak = 0;
  const cursor = new Date();
  // Today may not be active yet; start counting from today if active, else yesterday
  const today = byDate.get(todayStr(cursor));
  if (!today?.active) cursor.setDate(cursor.getDate() - 1);
  for (;;) {
    const log = byDate.get(todayStr(cursor));
    if (log?.active) {
      streak += 1;
    } else if (log?.graceConsumed) {
      // pause, don't break
    } else {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
