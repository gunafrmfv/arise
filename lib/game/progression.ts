// Quest lifecycle, arc/episode unlocking, and rank progression (§4.2, §4.4).

import fs from "fs";
import path from "path";
import { prisma } from "@/lib/db";
import { grantXp, getPlayer } from "./xp";
import { markActiveToday, todayStr } from "./activity";
import { qualityMultiplier, nextRank, RANKS, RANKUP_XP, type StatCode } from "./constants";
import { checkAchievements } from "./achievements";

interface RankupEval {
  name: string;
  brief: string;
  deliverable: string;
  acceptance_criteria: string[];
  xp: number;
  conditions?: { all_stats_min?: number; a_rank_gate_cleared?: boolean };
}

function loadRankupEvals(): Record<string, RankupEval> {
  const file = path.join(process.cwd(), "seed", "rankup-evals.json");
  return JSON.parse(fs.readFileSync(file, "utf-8"));
}

/** The single active track: next incomplete non-side quest in the active arc. */
export async function getTodaysQuest() {
  const arc = await prisma.arc.findFirst({ where: { status: "ACTIVE" }, orderBy: { number: "asc" } });
  if (!arc) return null;
  return prisma.quest.findFirst({
    where: {
      arcId: arc.id,
      type: { notIn: ["SIDE", "RANKUP"] },
      status: { in: ["AVAILABLE", "IN_PROGRESS", "SUBMITTED"] },
    },
    orderBy: { order: "asc" },
    include: { episode: true, arc: true },
  });
}

/** §4.4: at most 1 quest may be banked ahead per day — i.e. max 2 clears/day on the main track. */
export async function canClearAnotherToday(): Promise<boolean> {
  const start = new Date(todayStr() + "T00:00:00");
  const cleared = await prisma.quest.count({
    where: { clearedAt: { gte: start }, type: { notIn: ["SIDE"] } },
  });
  return cleared < 2;
}

/**
 * Clear a quest: grant XP (scaled by Critic multiplier), advance the queue,
 * unlock the next episode/arc as needed, fire notifications.
 */
export async function clearQuest(questId: number, attempt = 1, criticApproved = false) {
  const quest = await prisma.quest.findUnique({
    where: { id: questId },
    include: { episode: true, arc: true },
  });
  if (!quest || quest.status === "CLEARED") return null;

  const multiplier = quest.criticReview && criticApproved ? qualityMultiplier(attempt) : 1;
  const source =
    quest.type === "MINI_BOSS" ? "MINI_BOSS" :
    quest.type === "BOSS" ? "BOSS" :
    quest.type === "RANKUP" ? "RANKUP" :
    quest.type === "SIDE" ? "SIDE_QUEST" : "QUEST";

  const statWeights = JSON.parse(quest.statWeights || "{}") as Partial<Record<StatCode, number>>;

  await prisma.quest.update({
    where: { id: questId },
    data: { status: "CLEARED", clearedAt: new Date() },
  });

  const result = await grantXp({
    source,
    refId: quest.id,
    label: quest.name,
    baseXp: quest.xp,
    multiplier,
    statWeights,
  });

  await markActiveToday(`Cleared quest: ${quest.name}`);

  await prisma.systemNotification.create({
    data: {
      kind: "QUEST_COMPLETE",
      title: quest.type === "BOSS" ? "BOSS BATTLE CLEARED" : "QUEST COMPLETE",
      body: `${quest.name} — ${result.amount} XP`,
    },
  });

  await advanceProgression(quest.arcId, quest.episodeId);
  if (quest.type === "RANKUP") await applyRankUp();
  await checkAchievements();

  return result;
}

/** Unlock next quest, close finished episodes, clear arcs when the boss falls. */
async function advanceProgression(arcId: number, episodeId: number | null) {
  // Unlock the next locked quest in this arc's ordered queue
  const nextQuest = await prisma.quest.findFirst({
    where: { arcId, status: "LOCKED", type: { notIn: ["SIDE", "RANKUP"] } },
    orderBy: { order: "asc" },
  });
  if (nextQuest) {
    await prisma.quest.update({ where: { id: nextQuest.id }, data: { status: "AVAILABLE" } });
    if (nextQuest.episodeId && nextQuest.episodeId !== episodeId) {
      await prisma.episode.updateMany({
        where: { id: nextQuest.episodeId, status: "LOCKED" },
        data: { status: "ACTIVE" },
      });
    }
  }

  // Episode cleared when all its quests are cleared (reflection/knowledge check tracked separately)
  if (episodeId) {
    const remaining = await prisma.quest.count({
      where: { episodeId, status: { not: "CLEARED" } },
    });
    if (remaining === 0) {
      await prisma.episode.update({ where: { id: episodeId }, data: { status: "CLEARED" } });
    }
  }

  // Arc cleared when its BOSS quest is cleared
  const boss = await prisma.quest.findFirst({ where: { arcId, type: "BOSS" } });
  if (boss?.status === "CLEARED") {
    const arc = await prisma.arc.findUnique({ where: { id: arcId } });
    if (arc && arc.status !== "CLEARED") {
      await prisma.arc.update({ where: { id: arcId }, data: { status: "CLEARED" } });
      // Activate the next arc
      const next = await prisma.arc.findFirst({
        where: { number: arc.number + 1 },
      });
      if (next && next.status === "LOCKED") {
        await prisma.arc.update({ where: { id: next.id }, data: { status: "ACTIVE" } });
        const firstQuest = await prisma.quest.findFirst({
          where: { arcId: next.id, type: { notIn: ["SIDE", "RANKUP"] } },
          orderBy: { order: "asc" },
        });
        if (firstQuest) {
          await prisma.quest.update({ where: { id: firstQuest.id }, data: { status: "AVAILABLE" } });
          if (firstQuest.episodeId) {
            await prisma.episode.update({ where: { id: firstQuest.episodeId }, data: { status: "ACTIVE" } });
          }
        }
      }
      await maybeAnnounceRankUp();
    }
  }
}

/**
 * Rank-up is available when all required arcs for the next rank are cleared
 * (§4.2), plus the Final Evaluation's extra conditions for Shadow Monarch
 * (all stats ≥ 60, at least one A-rank Gate cleared).
 */
export async function rankUpAvailable(): Promise<boolean> {
  const player = await getPlayer();
  const next = nextRank(player.rank);
  if (!next) return false;
  const clearedArcs = await prisma.arc.findMany({ where: { status: "CLEARED" } });
  const clearedNumbers = new Set(clearedArcs.map((a) => a.number));
  if (!next.requiredArcs.every((n) => clearedNumbers.has(n))) return false;

  const evalDef = loadRankupEvals()[next.code];
  if (evalDef?.conditions) {
    if (evalDef.conditions.all_stats_min) {
      const stats = await prisma.statValue.findMany();
      if (stats.length < 6 || stats.some((s) => s.value < evalDef.conditions!.all_stats_min!)) {
        return false;
      }
    }
    if (evalDef.conditions.a_rank_gate_cleared) {
      const aGates = await prisma.gate.count({ where: { rank: "A", status: "CLEARED" } });
      if (aGates === 0) return false;
    }
  }
  return true;
}

async function maybeAnnounceRankUp() {
  if (await rankUpAvailable()) {
    const player = await getPlayer();
    const next = nextRank(player.rank);
    if (!next) return;
    // Create the rank-up evaluation quest if it doesn't exist yet
    const existing = await prisma.quest.findFirst({
      where: { type: "RANKUP", status: { in: ["AVAILABLE", "IN_PROGRESS", "SUBMITTED"] } },
    });
    if (!existing) {
      const lastArcNum = Math.max(...next.requiredArcs);
      const arc = await prisma.arc.findFirst({ where: { number: lastArcNum } });
      if (arc) {
        const evalDef = loadRankupEvals()[next.code];
        await prisma.quest.create({
          data: {
            arcId: arc.id,
            type: "RANKUP",
            name: evalDef?.name ?? `RANK-UP EVALUATION: ${next.label}`,
            brief:
              evalDef?.brief ??
              `A composite challenge spanning Arcs ${next.requiredArcs.join(", ")}. Demonstrate the full capability expected of a ${next.title}.`,
            deliverable: evalDef?.deliverable ?? "Integrated deliverable + mandatory written rationale.",
            criteria: JSON.stringify(
              evalDef?.acceptance_criteria ?? [
                "Demonstrates capability across all arcs of this rank",
                "Production-ready quality",
                "Rationale articulates decisions and tradeoffs",
              ]
            ),
            estMinutes: 180,
            xp: evalDef?.xp ?? RANKUP_XP,
            statWeights: "{}",
            criticReview: true,
            status: "AVAILABLE",
            order: 9000,
          },
        });
      }
    }
    await prisma.systemNotification.create({
      data: {
        kind: "RANK_UP",
        title: "CONDITIONS MET",
        body: `RANK-UP EVALUATION AVAILABLE — ${next.label} · ${next.title}`,
      },
    });
  }
}

/** Called when a RANKUP quest clears: promote the player. Ranks are permanent. */
async function applyRankUp() {
  const player = await getPlayer();
  const next = nextRank(player.rank);
  if (!next) return;
  await prisma.player.update({
    where: { id: player.id },
    data: { rank: next.code, title: next.title },
  });
  await prisma.systemNotification.create({
    data: {
      kind: "RANK_UP",
      title: `RANK UP — ${next.label}`,
      body: `You are now ${next.label} — ${next.title}.`,
    },
  });
}

export { RANKS };
