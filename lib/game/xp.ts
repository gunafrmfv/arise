// The XP ledger service. ALL XP mutations in ARISE go through grantXp /
// applyPenalty — never write Player.xp or XpEvent directly elsewhere.

import { prisma } from "@/lib/db";
import { MAX_LEVEL, xpToNext, STATS, type StatCode } from "./constants";

export interface XpGrant {
  source: string;
  refId?: number;
  label?: string;
  baseXp: number;
  multiplier?: number;
  /** stat weights, scaled by multiplier when applied */
  statWeights?: Partial<Record<StatCode, number>>;
}

export interface XpResult {
  amount: number;
  levelsGained: number;
  newLevel: number;
}

export async function getPlayer() {
  let player = await prisma.player.findFirst();
  if (!player) {
    player = await prisma.player.create({ data: { name: "Player" } });
  }
  return player;
}

export async function grantXp(grant: XpGrant): Promise<XpResult> {
  const player = await getPlayer();
  const multiplier = grant.multiplier ?? 1;
  const amount = Math.round(grant.baseXp * multiplier);

  await prisma.xpEvent.create({
    data: {
      source: grant.source,
      refId: grant.refId,
      label: grant.label ?? "",
      baseXp: grant.baseXp,
      multiplier,
      amount,
    },
  });

  // Level-up walk
  let level = player.level;
  let levelXp = player.levelXp + amount;
  let levelsGained = 0;
  while (level < MAX_LEVEL && levelXp >= xpToNext(level)) {
    levelXp -= xpToNext(level);
    level += 1;
    levelsGained += 1;
  }

  await prisma.player.update({
    where: { id: player.id },
    data: { xp: player.xp + amount, level, levelXp },
  });

  if (grant.statWeights) {
    await applyStatGains(grant.statWeights, multiplier);
  }

  if (levelsGained > 0) {
    await prisma.systemNotification.create({
      data: {
        kind: "NOTIFICATION",
        title: `LEVEL UP — LV.${level}`,
        body: `You have reached level ${level}.`,
      },
    });
  }

  return { amount, levelsGained, newLevel: level };
}

/**
 * XP decay (§4.6): deduct 1% of current-level progress XP, min 25, never
 * dropping below the current level floor. Ranks are never lost.
 */
export async function applyPenalty(label: string): Promise<number> {
  const player = await getPlayer();
  const deduction = Math.max(25, Math.round(player.levelXp * 0.01));
  const applied = Math.min(deduction, player.levelXp); // level floor

  await prisma.xpEvent.create({
    data: {
      source: "SYSTEM_PENALTY",
      label,
      baseXp: -deduction,
      multiplier: 1,
      amount: -applied,
    },
  });

  await prisma.player.update({
    where: { id: player.id },
    data: { xp: Math.max(0, player.xp - applied), levelXp: player.levelXp - applied },
  });

  return applied;
}

async function applyStatGains(
  weights: Partial<Record<StatCode, number>>,
  multiplier: number
) {
  for (const stat of STATS) {
    const w = weights[stat];
    if (!w) continue;
    const existing = await prisma.statValue.findUnique({ where: { stat } });
    const value = Math.min(100, (existing?.value ?? 0) + w * multiplier);
    await prisma.statValue.upsert({
      where: { stat },
      update: { value },
      create: { stat, value },
    });
  }
}

/** Direct stat bonus (e.g. Critic criterion score >= 8 on a boss → +2). */
export async function grantStatBonus(stat: StatCode, points: number) {
  const existing = await prisma.statValue.findUnique({ where: { stat } });
  const value = Math.min(100, (existing?.value ?? 0) + points);
  await prisma.statValue.upsert({
    where: { stat },
    update: { value },
    create: { stat, value },
  });
}

export async function getStats(): Promise<Record<StatCode, number>> {
  const rows = await prisma.statValue.findMany();
  const out = Object.fromEntries(STATS.map((s) => [s, 0])) as Record<StatCode, number>;
  for (const r of rows) out[r.stat as StatCode] = Math.round(r.value * 10) / 10;
  return out;
}
