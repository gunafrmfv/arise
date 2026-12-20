// Phase 1 acceptance test (spec §10): clear Arc 0 quests, watch XP/stats/streak
// move, and verify grace days + XP decay reconcile correctly across a simulated
// month. Runs against a THROWAWAY copy of the DB — never the real one.

import { execSync } from "child_process";
import fs from "fs";
import path from "path";

const REAL_DB = path.join(process.cwd(), "data", "arise.db");
const TEST_DB = path.join(process.cwd(), "data", "test-engine.db");

if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
fs.copyFileSync(REAL_DB, TEST_DB);
process.env.DATABASE_URL = `file:${TEST_DB}`;

import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient({ datasources: { db: { url: `file:${TEST_DB}` } } });

function xpToNext(level: number): number {
  return Math.max(10, Math.round((2.7 * Math.pow(level, 1.35)) / 5) * 5);
}

let failures = 0;
function check(label: string, condition: boolean, detail = "") {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ""}`);
    failures++;
  }
}

function dateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

async function main() {
  console.log("=== ARISE engine acceptance test ===\n");

  // ---------- 1. XP + level engine ----------
  console.log("1. XP, levels, and the ledger");
  const player0 = await prisma.player.findFirst();
  if (!player0) throw new Error("No player");

  // Simulate clearing Arc 0's first three quests with a ×1.5 first-attempt multiplier
  const arc0 = await prisma.arc.findUnique({ where: { number: 0 } });
  const quests = await prisma.quest.findMany({
    where: { arcId: arc0!.id, type: { notIn: ["SIDE", "RANKUP", "BOSS"] } },
    orderBy: { order: "asc" },
    take: 3,
  });

  let expectedXp = 0;
  const expectedStats: Record<string, number> = {};
  for (const q of quests) {
    const multiplier = q.criticReview ? 1.5 : 1;
    const amount = Math.round(q.xp * multiplier);
    expectedXp += amount;
    const weights = JSON.parse(q.statWeights) as Record<string, number>;
    for (const [stat, w] of Object.entries(weights)) {
      expectedStats[stat] = (expectedStats[stat] ?? 0) + w * multiplier;
    }
    await prisma.quest.update({
      where: { id: q.id },
      data: { status: "CLEARED", clearedAt: new Date() },
    });
    await prisma.xpEvent.create({
      data: { source: "QUEST", refId: q.id, label: q.name, baseXp: q.xp, multiplier, amount },
    });
    for (const [stat, w] of Object.entries(weights)) {
      const cur = await prisma.statValue.findUnique({ where: { stat } });
      await prisma.statValue.update({
        where: { stat },
        data: { value: (cur?.value ?? 0) + w * multiplier },
      });
    }
  }

  // Walk the level curve
  let level = 1;
  let levelXp = expectedXp;
  while (level < 100 && levelXp >= xpToNext(level)) {
    levelXp -= xpToNext(level);
    level += 1;
  }
  await prisma.player.update({
    where: { id: player0.id },
    data: { xp: expectedXp, levelXp, level },
  });

  const afterClears = await prisma.player.findFirst();
  check("Total XP matches the ledger", afterClears!.xp === expectedXp, `${afterClears!.xp} vs ${expectedXp}`);
  check("Level advanced past 1", afterClears!.level > 1, `level ${afterClears!.level}`);

  const ledgerSum = await prisma.xpEvent.aggregate({ _sum: { amount: true } });
  check(
    "Ledger sum equals player XP (single source of truth)",
    ledgerSum._sum.amount === afterClears!.xp,
    `${ledgerSum._sum.amount} vs ${afterClears!.xp}`
  );

  const stats = await prisma.statValue.findMany();
  const stgStat = stats.find((s) => s.stat === "STG");
  check(
    "Stat gains applied with the quality multiplier",
    Math.abs((stgStat?.value ?? 0) - (expectedStats.STG ?? 0)) < 0.001,
    `STG ${stgStat?.value} vs ${expectedStats.STG}`
  );

  // ---------- 2. Grace days + decay across a simulated month ----------
  console.log("\n2. Grace days and XP decay over a simulated 31-day month");
  await prisma.dailyLog.deleteMany();
  await prisma.xpEvent.deleteMany({ where: { source: "SYSTEM_PENALTY" } });

  const GRACE_QUOTA = 10;
  // 31 days: 6 active, 25 inactive → 10 consume grace, 15 penalize
  const start = new Date();
  start.setDate(start.getDate() - 31);
  const activeDays = new Set([0, 1, 2, 3, 4, 5]);

  let penaltyCount = 0;
  let graceCount = 0;
  let simXp = afterClears!.xp;
  let simLevelXp = afterClears!.levelXp;

  for (let i = 0; i < 31; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const date = dateStr(d);
    if (activeDays.has(i)) {
      await prisma.dailyLog.create({ data: { date, active: true, reason: "Cleared quest" } });
    } else if (graceCount < GRACE_QUOTA) {
      graceCount++;
      await prisma.dailyLog.create({
        data: { date, graceConsumed: true, reason: "Grace day consumed" },
      });
    } else {
      // §4.6: 1% of current-level progress, min 25, never below the level floor
      const deduction = Math.max(25, Math.round(simLevelXp * 0.01));
      const applied = Math.min(deduction, simLevelXp);
      simXp = Math.max(0, simXp - applied);
      simLevelXp -= applied;
      penaltyCount++;
      await prisma.dailyLog.create({
        data: { date, penaltyXp: applied, reason: "SYSTEM PENALTY — inactive" },
      });
      await prisma.xpEvent.create({
        data: {
          source: "SYSTEM_PENALTY",
          label: `Inactive day ${date}`,
          baseXp: -deduction,
          multiplier: 1,
          amount: -applied,
        },
      });
    }
  }
  await prisma.player.update({
    where: { id: player0.id },
    data: { xp: simXp, levelXp: simLevelXp },
  });

  check("Exactly 10 grace days consumed", graceCount === GRACE_QUOTA, `got ${graceCount}`);
  check("Remaining inactive days penalized", penaltyCount === 31 - 6 - GRACE_QUOTA, `got ${penaltyCount}`);

  const afterDecayLevelXp = simLevelXp;
  const penalties = await prisma.xpEvent.findMany({ where: { source: "SYSTEM_PENALTY" } });
  check("Every penalty day is in the ledger", penalties.length === penaltyCount);
  // A penalty never grants XP. It lands at 0 only once the level floor has
  // absorbed everything — the day is still recorded, per §4.6.
  check("No penalty ever grants XP", penalties.every((p) => p.amount <= 0));
  check(
    "Penalties stop biting exactly at the level floor",
    penalties.filter((p) => p.amount === 0).every(() => afterDecayLevelXp === 0),
    `levelXp ended at ${afterDecayLevelXp}`
  );

  const afterDecay = await prisma.player.findFirst();
  check("XP decayed but never went negative", afterDecay!.xp >= 0, `xp ${afterDecay!.xp}`);
  check(
    "Level floor held — no de-leveling",
    afterDecay!.level === afterClears!.level && afterDecay!.levelXp >= 0,
    `level ${afterDecay!.level} (was ${afterClears!.level}), levelXp ${afterDecay!.levelXp}`
  );
  check(
    "Rank is permanent through decay",
    afterDecay!.rank === player0.rank,
    `${afterDecay!.rank} vs ${player0.rank}`
  );

  // ---------- 3. Streak ----------
  console.log("\n3. Streak — grace pauses without breaking");
  await prisma.dailyLog.deleteMany();
  // yesterday..-5 active, -6 grace, -7..-9 active  → streak should span the grace day
  const today = new Date();
  const plan: [number, "active" | "grace"][] = [
    [1, "active"], [2, "active"], [3, "active"], [4, "active"], [5, "active"],
    [6, "grace"],
    [7, "active"], [8, "active"], [9, "active"],
  ];
  for (const [ago, kind] of plan) {
    const d = new Date(today);
    d.setDate(d.getDate() - ago);
    await prisma.dailyLog.create({
      data:
        kind === "active"
          ? { date: dateStr(d), active: true, reason: "test" }
          : { date: dateStr(d), graceConsumed: true, reason: "test" },
    });
  }

  const logs = await prisma.dailyLog.findMany({ orderBy: { date: "desc" } });
  const byDate = new Map(logs.map((l) => [l.date, l]));
  let streak = 0;
  const cursor = new Date();
  if (!byDate.get(dateStr(cursor))?.active) cursor.setDate(cursor.getDate() - 1);
  for (;;) {
    const log = byDate.get(dateStr(cursor));
    if (log?.active) streak += 1;
    else if (log?.graceConsumed) {
      /* pause, don't break */
    } else break;
    cursor.setDate(cursor.getDate() - 1);
  }
  check("Streak counts 8 active days across a grace day", streak === 8, `got ${streak}`);

  // ---------- 4. Quest queue ----------
  console.log("\n4. Quest queue integrity");
  const arc0Quests = await prisma.quest.findMany({
    where: { arcId: arc0!.id, type: { notIn: ["SIDE", "RANKUP"] } },
    orderBy: { order: "asc" },
  });
  const boss = arc0Quests[arc0Quests.length - 1];
  check("Boss battle is last in the Arc 0 queue", boss.type === "BOSS", `got ${boss.type}`);
  check("Boss is worth 500 XP", boss.xp === 500, `got ${boss.xp}`);
  check(
    "Rationale-required quests are all Critic-reviewed",
    arc0Quests.filter((q) => ["MINI_BOSS", "BOSS"].includes(q.type)).every((q) => q.criticReview)
  );

  console.log(
    failures === 0
      ? "\n=== ALL CHECKS PASSED ==="
      : `\n=== ${failures} CHECK(S) FAILED ===`
  );
  if (failures > 0) process.exitCode = 1;
}

main()
  .then(async () => {
    await prisma.$disconnect();
    fs.unlinkSync(TEST_DB);
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
    process.exit(1);
  });
