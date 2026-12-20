// Audits the seeded DB against ARISE Volume 2's fixed XP economy and
// structural rules. Run after any seed change.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Vol 2: "XP economy (fixed): Practice 60-100 · Reverse-Eng 100 · Sprint 80 ·
// Mini Boss 200 · Boss Battle 500 · Rank-Up Evaluation 1000."
const XP_RULES: Record<string, [number, number]> = {
  PRACTICE: [60, 100],
  REVERSE_ENG: [100, 100],
  SPRINT: [80, 80],
  MINI_BOSS: [200, 200],
  BOSS: [500, 500],
};

const EXPECTED_ARCS: Record<number, { name: string; boss: string; stats: string[] }> = {
  0: { name: "The Awakening", boss: "The Founder's Table", stats: ["STG"] },
  1: { name: "Understanding Problems", boss: "The Bleeding App", stats: ["RES", "STG"] },
  2: { name: "Understanding Users", boss: "Five Voices", stats: ["RES"] },
  3: { name: "Information Architecture", boss: "The Tower of Notion", stats: ["ARC"] },
  4: { name: "Workflow Design", boss: "The Engine of Jira", stats: ["ARC"] },
  5: { name: "Wireframing", boss: "The Hundred", stats: ["INT", "ARC"] },
  6: { name: "Interaction Design", boss: "The Sound of Spotify", stats: ["INT"] },
  7: { name: "Visual Design", boss: "The Linear Standard", stats: ["VIS"] },
  8: { name: "Design Systems", boss: "The Forge", stats: ["ARC", "VIS"] },
  9: { name: "Enterprise UX", boss: "The Citadel", stats: ["ARC", "COM"] },
  10: { name: "Product Strategy", boss: "The War Room", stats: ["STG"] },
  11: { name: "UX Research", boss: "The Trial", stats: ["RES"] },
  12: { name: "Branding", boss: "The Sigil", stats: ["VIS"] },
  13: { name: "Marketing Design", boss: "The Conversion", stats: ["VIS", "STG"] },
  14: { name: "Motion", boss: "The Awakening Sequence", stats: ["INT"] },
  15: { name: "Developer Collaboration", boss: "The Shipment", stats: ["COM"] },
  16: { name: "Freelancing", boss: "The Contract", stats: ["COM", "STG"] },
  17: { name: "Agency Building", boss: "The Studio", stats: ["STG", "COM"] },
};

async function main() {
  const problems: string[] = [];
  const arcs = await prisma.arc.findMany({
    orderBy: { number: "asc" },
    include: {
      episodes: { orderBy: { order: "asc" }, include: { theoryItems: true, quests: true } },
      quests: { orderBy: { order: "asc" } },
    },
  });

  if (arcs.length !== 18) problems.push(`Expected 18 arcs, found ${arcs.length}`);

  for (const [numStr, expected] of Object.entries(EXPECTED_ARCS)) {
    const num = Number(numStr);
    const arc = arcs.find((a) => a.number === num);
    if (!arc) {
      problems.push(`Arc ${num} missing`);
      continue;
    }
    if (arc.name !== expected.name) {
      problems.push(`Arc ${num} name: "${arc.name}" ≠ "${expected.name}"`);
    }
    const stats = JSON.parse(arc.stats) as string[];
    if (stats.join(",") !== expected.stats.join(",")) {
      problems.push(`Arc ${num} stats: [${stats}] ≠ [${expected.stats}]`);
    }
    const boss = arc.quests.find((q) => q.type === "BOSS");
    if (!boss) problems.push(`Arc ${num} has no BOSS quest`);
    else {
      if (boss.name !== expected.boss) {
        problems.push(`Arc ${num} boss: "${boss.name}" ≠ "${expected.boss}"`);
      }
      if (boss.xp !== 500) problems.push(`Arc ${num} boss XP ${boss.xp} ≠ 500`);
      // Boss must be last in the arc's queue
      const maxOrder = Math.max(...arc.quests.map((q) => q.order));
      if (boss.order !== maxOrder) {
        problems.push(`Arc ${num} boss is not last in the queue (order ${boss.order} of ${maxOrder})`);
      }
    }
    if (arc.episodes.length === 0) problems.push(`Arc ${num} has no episodes`);

    // Every episode needs lore + at least one quest; theory titles where the doc gives them
    for (const ep of arc.episodes) {
      if (!ep.lore.trim()) problems.push(`Arc ${num} "${ep.name}": missing lore`);
      if (ep.quests.length === 0) problems.push(`Arc ${num} "${ep.name}": no quests`);
    }

    // arc.quests already includes episode quests (they carry arcId)
    const trackQuests = arc.quests.filter((q) => q.type !== "SIDE" && q.type !== "RANKUP");

    // XP economy
    for (const q of trackQuests) {
      const rule = XP_RULES[q.type];
      if (!rule) continue;
      if (q.xp < rule[0] || q.xp > rule[1]) {
        problems.push(`Arc ${num} "${q.name}" (${q.type}) XP ${q.xp} outside ${rule[0]}-${rule[1]}`);
      }
    }

    // Quest order is the daily-quest queue: must be unique and gapless
    const orders = trackQuests.map((q) => q.order).sort((a, b) => a - b);
    const dupes = orders.filter((o, i) => i > 0 && o === orders[i - 1]);
    if (dupes.length) {
      problems.push(`Arc ${num} has duplicate quest orders: ${Array.from(new Set(dupes)).join(", ")}`);
    }
    for (let i = 0; i < orders.length; i++) {
      if (orders[i] !== i + 1) {
        problems.push(`Arc ${num} quest order has a gap at position ${i + 1} (got ${orders[i]})`);
        break;
      }
    }
  }

  // Rationale requirement: MINI_BOSS + BOSS must be Critic-reviewed
  const bossTier = await prisma.quest.findMany({
    where: { type: { in: ["MINI_BOSS", "BOSS"] }, criticReview: false },
  });
  for (const q of bossTier) problems.push(`"${q.name}" is boss-tier but criticReview=false`);

  // Side quests + achievements
  const sideCount = await prisma.quest.count({ where: { type: "SIDE" } });
  if (sideCount < 40) problems.push(`Side quest pool is ${sideCount}, expected ~40`);
  const achCount = await prisma.achievement.count();
  if (achCount < 15) problems.push(`Only ${achCount} achievements seeded`);

  // Totals
  const allQuests = await prisma.quest.findMany({ where: { type: { not: "SIDE" } } });
  const episodes = await prisma.episode.count();
  const theory = await prisma.theoryItem.count();

  console.log("--- ARISE curriculum verification ---");
  console.log(`Arcs: ${arcs.length} · Episodes: ${episodes} · Quests: ${allQuests.length} · Theory items: ${theory}`);
  console.log(`Side quests: ${sideCount} · Achievements: ${achCount}`);
  const byType = allQuests.reduce<Record<string, number>>((acc, q) => {
    acc[q.type] = (acc[q.type] ?? 0) + 1;
    return acc;
  }, {});
  console.log("By type:", byType);
  console.log("");

  if (problems.length === 0) {
    console.log("✓ Curriculum matches Volume 2. No discrepancies.");
  } else {
    console.log(`✗ ${problems.length} discrepancies:`);
    for (const p of problems) console.log("  -", p);
    process.exitCode = 1;
  }
}

main().then(() => prisma.$disconnect());
