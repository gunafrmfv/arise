"use server";

// Server actions for Phase 1 interactions. XP flows only through lib/game/xp.

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { grantXp } from "@/lib/game/xp";
import { markActiveToday } from "@/lib/game/activity";
import { clearQuest, canClearAnotherToday } from "@/lib/game/progression";
import { checkAchievements } from "@/lib/game/achievements";
import { KNOWLEDGE_CHECK_XP } from "@/lib/game/constants";

export async function toggleTheoryItem(id: number) {
  const item = await prisma.theoryItem.findUnique({ where: { id } });
  if (!item) return;
  await prisma.theoryItem.update({ where: { id }, data: { checked: !item.checked } });
  revalidatePath("/", "layout");
}

export async function saveTheoryNote(id: number, note: string) {
  await prisma.theoryItem.update({ where: { id }, data: { note } });
  revalidatePath("/", "layout");
}

export async function startQuest(questId: number) {
  await prisma.quest.updateMany({
    where: { id: questId, status: "AVAILABLE" },
    data: { status: "IN_PROGRESS" },
  });
  revalidatePath("/", "layout");
}

/** Self-clear for quests with critic_review=false. Critic quests go through submission. */
export async function selfClearQuest(questId: number): Promise<{ error?: string }> {
  const quest = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest) return { error: "Quest not found" };
  if (quest.criticReview) return { error: "This quest requires Critic review." };
  if (quest.type !== "SIDE" && !(await canClearAnotherToday())) {
    return { error: "Daily limit reached: at most 1 quest banked ahead per day." };
  }
  await clearQuest(questId, 1, false);
  revalidatePath("/", "layout");
  return {};
}

export async function completeSideQuest(questId: number) {
  const quest = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest || quest.type !== "SIDE" || quest.status === "CLEARED") return;
  await prisma.quest.update({
    where: { id: questId },
    data: { status: "CLEARED", clearedAt: new Date() },
  });
  await grantXp({ source: "SIDE_QUEST", refId: quest.id, label: quest.name, baseXp: quest.xp });
  await markActiveToday(`Side quest: ${quest.name}`);
  await checkAchievements();
  revalidatePath("/", "layout");
}

export async function completeKnowledgeCheck(episodeId: number, text: string) {
  const ep = await prisma.episode.findUnique({ where: { id: episodeId } });
  if (!ep || ep.knowledgeCheckDone || !text.trim()) return;
  await prisma.episode.update({
    where: { id: episodeId },
    data: { knowledgeCheckDone: true, knowledgeCheckText: text },
  });
  await grantXp({
    source: "KNOWLEDGE_CHECK",
    refId: episodeId,
    label: `Knowledge check: ${ep.name}`,
    baseXp: KNOWLEDGE_CHECK_XP,
  });
  await markActiveToday(`Knowledge check: ${ep.name}`);
  revalidatePath("/", "layout");
}

/** Reflection: writes a Codex entry and closes the episode's reflection beat. */
export async function saveReflection(episodeId: number, title: string, bodyMd: string) {
  const ep = await prisma.episode.findUnique({
    where: { id: episodeId },
    include: { arc: true },
  });
  if (!ep || !bodyMd.trim()) return;
  await prisma.codexEntry.create({
    data: {
      title: title.trim() || `Reflection — ${ep.name}`,
      bodyMd,
      tags: JSON.stringify([`arc-${ep.arc.number}`, "reflection"]),
      episodeId,
    },
  });
  await prisma.episode.update({ where: { id: episodeId }, data: { reflectionDone: true } });
  await markActiveToday(`Reflection: ${ep.name}`);
  await checkAchievements();
  revalidatePath("/", "layout");
}

export async function createCodexEntry(title: string, bodyMd: string, tags: string[]) {
  if (!title.trim()) return;
  await prisma.codexEntry.create({
    data: { title, bodyMd, tags: JSON.stringify(tags) },
  });
  await checkAchievements();
  revalidatePath("/codex");
}

export async function updateCodexEntry(id: number, title: string, bodyMd: string, tags: string[]) {
  await prisma.codexEntry.update({
    where: { id },
    data: { title, bodyMd, tags: JSON.stringify(tags) },
  });
  revalidatePath("/codex");
}

export async function deleteCodexEntry(id: number) {
  await prisma.codexEntry.delete({ where: { id } });
  revalidatePath("/codex");
}

export async function markNotificationsSeen() {
  await prisma.systemNotification.updateMany({ where: { seen: false }, data: { seen: true } });
  revalidatePath("/", "layout");
}
