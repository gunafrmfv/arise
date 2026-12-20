import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/** Human-readable JSON export of everything the Player has produced. */
export async function GET() {
  const [player, stats, xpEvents, dailyLogs, arcs, gates, artifacts, codex, achievements, reviews] =
    await Promise.all([
      prisma.player.findFirst(),
      prisma.statValue.findMany(),
      prisma.xpEvent.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.dailyLog.findMany({ orderBy: { date: "asc" } }),
      prisma.arc.findMany({
        orderBy: { number: "asc" },
        include: {
          episodes: { orderBy: { order: "asc" }, include: { theoryItems: true } },
          quests: { orderBy: { order: "asc" } },
        },
      }),
      prisma.gate.findMany({ include: { objectives: true } }),
      prisma.artifact.findMany(),
      prisma.codexEntry.findMany({ orderBy: { createdAt: "asc" } }),
      prisma.achievement.findMany(),
      prisma.criticReview.findMany({ include: { submission: true } }),
    ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    player,
    stats,
    xpEvents,
    dailyLogs,
    arcs,
    gates,
    artifacts,
    codex,
    achievements,
    criticReviews: reviews,
  };

  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="arise-export-${stamp}.json"`,
    },
  });
}
