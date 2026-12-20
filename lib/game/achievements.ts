// Achievements engine (§4.10). checkAchievements() runs after significant
// actions; each unlocked achievement grants small XP and fires a notification.

import { prisma } from "@/lib/db";
import { grantXp } from "./xp";
import { STATS } from "./constants";

type Checker = () => Promise<boolean>;

const CHECKERS: Record<string, Checker> = {
  first_quest: async () =>
    (await prisma.quest.count({ where: { status: "CLEARED", type: { notIn: ["SIDE"] } } })) >= 1,
  first_critic_approval_first_try: async () =>
    (await prisma.criticReview.count({
      where: { verdict: "APPROVED", submission: { attempt: 1 } },
    })) >= 1,
  survived_boss_rejection: async () => {
    const rejected = await prisma.criticReview.findMany({
      where: { verdict: "REJECTED", submission: { quest: { type: "BOSS" } } },
      include: { submission: true },
    });
    for (const r of rejected) {
      if (!r.submission.questId) continue;
      const q = await prisma.quest.findUnique({ where: { id: r.submission.questId } });
      if (q?.status === "CLEARED") return true;
    }
    return false;
  },
  first_boss_clear: async () =>
    (await prisma.quest.count({ where: { type: "BOSS", status: "CLEARED" } })) >= 1,
  first_rank_up: async () => {
    const p = await prisma.player.findFirst();
    return !!p && p.rank !== "E";
  },
  streak_7: async () => (await streak()) >= 7,
  streak_30: async () => (await streak()) >= 30,
  streak_100: async () => (await streak()) >= 100,
  first_gate_cleared: async () =>
    (await prisma.gate.count({ where: { status: "CLEARED" } })) >= 1,
  first_a_rank_gate: async () =>
    (await prisma.gate.count({ where: { status: "CLEARED", rank: "A" } })) >= 1,
  first_artifact: async () => (await prisma.artifact.count()) >= 1,
  shadow_army_10: async () => (await prisma.artifact.count()) >= 10,
  codex_10: async () => (await prisma.codexEntry.count()) >= 10,
  codex_50: async () => (await prisma.codexEntry.count()) >= 50,
  all_stats_40: async () => {
    const rows = await prisma.statValue.findMany();
    const byStat = new Map(rows.map((r) => [r.stat, r.value]));
    return STATS.every((s) => (byStat.get(s) ?? 0) >= 40);
  },
  wireframes_100: async () =>
    (await prisma.quest.count({
      where: { status: "CLEARED", name: { contains: "Wireframe Sprint" } },
    })) >= 10,
  side_quest_10: async () =>
    (await prisma.quest.count({ where: { type: "SIDE", status: "CLEARED" } })) >= 10,
};

async function streak(): Promise<number> {
  const { getStreak } = await import("./activity");
  return getStreak();
}

export async function checkAchievements() {
  const locked = await prisma.achievement.findMany({ where: { unlockedAt: null } });
  for (const a of locked) {
    const checker = CHECKERS[a.code];
    if (!checker) continue;
    let hit = false;
    try {
      hit = await checker();
    } catch {
      continue;
    }
    if (hit) {
      await prisma.achievement.update({
        where: { id: a.id },
        data: { unlockedAt: new Date() },
      });
      await grantXp({
        source: "ACHIEVEMENT",
        refId: a.id,
        label: a.name,
        baseXp: a.xp,
      });
      await prisma.systemNotification.create({
        data: { kind: "ACHIEVEMENT", title: "ACHIEVEMENT UNLOCKED", body: a.name },
      });
    }
  }
}
