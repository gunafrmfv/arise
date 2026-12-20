"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";

export async function saveSettings(input: {
  graceDays: number;
  criticName: string;
  criticModel: string;
  playerName: string;
}) {
  // §4.6: grace days configurable 5-10
  const grace = Math.min(10, Math.max(5, input.graceDays));
  const entries: [string, string][] = [
    ["grace_days_per_month", String(grace)],
    ["critic_name", input.criticName.trim() || "VEX"],
    ["critic_model", input.criticModel.trim() || "claude-sonnet-4-6"],
  ];
  for (const [key, value] of entries) {
    await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  const player = await prisma.player.findFirst();
  if (player && input.playerName.trim()) {
    await prisma.player.update({ where: { id: player.id }, data: { name: input.playerName.trim() } });
  }
  revalidatePath("/", "layout");
}
