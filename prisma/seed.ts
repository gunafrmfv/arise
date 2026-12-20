// Seeds the DB from seed/*.json. Idempotent per arc: an arc that already
// exists in the DB is skipped, so re-running never wipes progress.
// All curriculum changes go through seed JSON — never hardcode quests.

import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";

const prisma = new PrismaClient();

interface QuestSeed {
  type: string;
  name: string;
  brief: string;
  deliverable?: string;
  acceptance_criteria?: string[];
  est_minutes?: number;
  xp?: number;
  stat_weights?: Record<string, number>;
  critic_review?: boolean;
  rationale_required?: boolean;
}

interface ArcSeed {
  arc: number;
  name: string;
  purpose: string;
  stats: string[];
  episodes: {
    name: string;
    lore?: string;
    theory?: string[];
    examples?: string[];
    quests: QuestSeed[];
  }[];
  boss_battle: QuestSeed & { deliverable?: string };
}

const TYPE_MAP: Record<string, string> = {
  practice: "PRACTICE",
  reverse_engineering: "REVERSE_ENG",
  sprint: "SPRINT",
  mini_boss: "MINI_BOSS",
};

async function seedArc(file: string) {
  const raw = JSON.parse(fs.readFileSync(file, "utf-8")) as ArcSeed;
  const existing = await prisma.arc.findUnique({ where: { number: raw.arc } });
  if (existing) {
    console.log(`Arc ${raw.arc} already seeded — skipping.`);
    return;
  }

  const arc = await prisma.arc.create({
    data: {
      number: raw.arc,
      name: raw.name,
      purpose: raw.purpose,
      stats: JSON.stringify(raw.stats),
      status: raw.arc === 0 ? "ACTIVE" : "LOCKED",
    },
  });

  let order = 0;
  for (let e = 0; e < raw.episodes.length; e++) {
    const ep = raw.episodes[e];
    const episode = await prisma.episode.create({
      data: {
        arcId: arc.id,
        order: e,
        name: ep.name,
        lore: ep.lore ?? "",
        examples: JSON.stringify(ep.examples ?? []),
        status: raw.arc === 0 && e === 0 ? "ACTIVE" : "LOCKED",
      },
    });
    for (const t of ep.theory ?? []) {
      await prisma.theoryItem.create({ data: { episodeId: episode.id, title: t } });
    }
    for (const q of ep.quests) {
      order += 1;
      await prisma.quest.create({
        data: {
          arcId: arc.id,
          episodeId: episode.id,
          order,
          type: TYPE_MAP[q.type] ?? "PRACTICE",
          name: q.name,
          brief: q.brief,
          deliverable: q.deliverable ?? "",
          criteria: JSON.stringify(q.acceptance_criteria ?? []),
          estMinutes: q.est_minutes ?? 120,
          xp: q.xp ?? 50,
          statWeights: JSON.stringify(q.stat_weights ?? {}),
          criticReview: q.critic_review ?? true,
          status: raw.arc === 0 && order === 1 ? "AVAILABLE" : "LOCKED",
        },
      });
    }
  }

  // Boss battle (last in queue)
  order += 1;
  const b = raw.boss_battle;
  await prisma.quest.create({
    data: {
      arcId: arc.id,
      order,
      type: "BOSS",
      name: b.name,
      brief: b.brief,
      deliverable: b.deliverable ?? "",
      criteria: JSON.stringify(b.acceptance_criteria ?? []),
      estMinutes: b.est_minutes ?? 180,
      xp: b.xp ?? 500,
      statWeights: JSON.stringify(b.stat_weights ?? {}),
      criticReview: true,
      status: "LOCKED",
    },
  });

  console.log(`Seeded Arc ${raw.arc}: ${raw.name}`);
}

async function main() {
  // Player
  if (!(await prisma.player.findFirst())) {
    await prisma.player.create({ data: { name: "Player" } });
    console.log("Player created.");
  }

  // Settings
  const defaults: Record<string, string> = {
    grace_days_per_month: "10",
    critic_name: "VEX",
    critic_model: "claude-sonnet-4-6",
  };
  for (const [key, value] of Object.entries(defaults)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  // Stats
  for (const stat of ["RES", "ARC", "INT", "VIS", "STG", "COM"]) {
    await prisma.statValue.upsert({ where: { stat }, update: {}, create: { stat, value: 0 } });
  }

  // Arcs
  const arcsDir = path.join(process.cwd(), "seed", "arcs");
  const files = fs.readdirSync(arcsDir).filter((f) => f.endsWith(".json")).sort();
  for (const f of files) await seedArc(path.join(arcsDir, f));

  // Side quest pool — stored as SIDE quests on arc 0 (pool, never LOCKED/AVAILABLE queue)
  const arc0 = await prisma.arc.findUnique({ where: { number: 0 } });
  if (arc0) {
    const sideCount = await prisma.quest.count({ where: { type: "SIDE" } });
    if (sideCount === 0) {
      const pool = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "seed", "side-quests.json"), "utf-8")
      ) as { name: string; xp: number; minutes: number }[];
      for (const s of pool) {
        await prisma.quest.create({
          data: {
            arcId: arc0.id,
            type: "SIDE",
            name: s.name,
            brief: s.name,
            estMinutes: s.minutes,
            xp: s.xp,
            criticReview: false,
            status: "AVAILABLE",
          },
        });
      }
      console.log(`Seeded ${pool.length} side quests.`);
    }
  }

  // Achievements
  const achievements = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "seed", "achievements.json"), "utf-8")
  ) as { code: string; name: string; description: string; hint: string; xp: number }[];
  for (const a of achievements) {
    await prisma.achievement.upsert({
      where: { code: a.code },
      update: { name: a.name, description: a.description, hint: a.hint, xp: a.xp },
      create: a,
    });
  }
  console.log(`Seeded ${achievements.length} achievements.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
