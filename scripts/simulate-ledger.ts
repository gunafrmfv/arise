// Appendix A §6: simulate the full-campaign XP ledger and report the landing
// level. Curriculum XP + knowledge checks + rank-up evals + achievements +
// typical Gate income, under realistic Critic multipliers.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function xpToNext(level: number): number {
  return Math.max(10, Math.round((2.7 * Math.pow(level, 1.35)) / 5) * 5);
}

function levelFor(totalXp: number): { level: number; into: number } {
  let level = 1;
  let rem = totalXp;
  while (level < 100 && rem >= xpToNext(level)) {
    rem -= xpToNext(level);
    level += 1;
  }
  return { level, into: rem };
}

async function main() {
  const quests = await prisma.quest.findMany({ where: { type: { not: "SIDE" } } });
  const episodes = await prisma.episode.count();

  // Multiplier assumptions: first-attempt approval ×1.5 on some, ×1.0 typical,
  // ×0.75 on retries. Weighted average for Critic-reviewed quests:
  const avgMultiplier = 0.3 * 1.5 + 0.55 * 1.0 + 0.15 * 0.75; // = 1.1125

  let questXp = 0;
  for (const q of quests) {
    questXp += q.criticReview ? Math.round(q.xp * avgMultiplier) : q.xp;
  }

  const knowledgeChecks = episodes * 25;
  const rankupEvals = 8 * 1000; // D..SHADOW_MONARCH (final eval included)
  const achievementsXp = (await prisma.achievement.findMany()).reduce((s, a) => s + a.xp, 0);

  // Typical Gate income over a 14-18 month campaign:
  // 2 E-gates, 2 D, 2 C, 1 B, 1 A; ~4 objectives each at rank objective XP.
  const gates: [string, number][] = [["E", 2], ["D", 2], ["C", 2], ["B", 1], ["A", 1]];
  const clearXp: Record<string, number> = { E: 300, D: 500, C: 800, B: 1200, A: 1500 };
  const objXp: Record<string, number> = { E: 50, D: 80, C: 110, B: 150, A: 200 };
  let gateXp = 0;
  for (const [rank, count] of gates) {
    gateXp += count * (clearXp[rank] + 4 * objXp[rank]);
  }

  // Artifacts: ~25 extractions over the campaign
  const artifactXp = 25 * 40;
  // Side quests: ~2/week over 70 weeks at ~20 XP
  const sideXp = 140 * 20;

  const total = questXp + knowledgeChecks + rankupEvals + achievementsXp + gateXp + artifactXp + sideXp;
  const { level, into } = levelFor(total);

  console.log("--- ARISE full-campaign ledger simulation ---");
  console.log(`Curriculum quests (${quests.length}, avg multiplier ${avgMultiplier.toFixed(3)}):`, questXp);
  console.log(`Knowledge checks (${episodes} episodes):`, knowledgeChecks);
  console.log("Rank-up evaluations (8):", rankupEvals);
  console.log("Achievements:", achievementsXp);
  console.log("Gates (8 typical):", gateXp);
  console.log("Artifacts (~25):", artifactXp);
  console.log("Side quests (~140):", sideXp);
  console.log("TOTAL XP:", total);
  console.log(`Landing: Level ${level} (+${into} into level)`);
  console.log(level >= 85 && level <= 95 ? "WITHIN TARGET BAND 85-95 ✓" : "OUTSIDE TARGET BAND 85-95 ✗");
}

main().then(() => prisma.$disconnect());
