"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { grantXp } from "@/lib/game/xp";
import { checkAchievements } from "@/lib/game/achievements";
import { clearGate, clearGateObjective, decomposeGate } from "@/lib/game/gates";
import { ARTIFACT_XP } from "@/lib/game/constants";

export async function proposeObjectives(input: {
  name: string;
  client: string;
  rank: string;
  description: string;
  deadline?: string;
}): Promise<{ objectives?: string[]; error?: string }> {
  try {
    const objectives = await decomposeGate(input);
    if (objectives.length === 0) return { error: "The System returned no objectives. Add them manually." };
    return { objectives };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Decomposition failed." };
  }
}

export async function createGate(input: {
  name: string;
  client: string;
  rank: string;
  description: string;
  deadline?: string;
  objectives: { name: string; estMinutes: number }[];
}) {
  const gate = await prisma.gate.create({
    data: {
      name: input.name,
      client: input.client,
      rank: input.rank,
      description: input.description,
      deadline: input.deadline ? new Date(input.deadline) : null,
      status: "IN_PROGRESS",
      objectives: {
        create: input.objectives.map((o) => ({ name: o.name, estMinutes: o.estMinutes })),
      },
    },
  });
  await prisma.systemNotification.create({
    data: {
      kind: "GATE",
      title: "GATE OPENED",
      body: `${gate.name} [${gate.rank}-Rank] — main track paused. Real work never penalizes the journey.`,
    },
  });
  revalidatePath("/", "layout");
  redirect(`/gates/${gate.id}`);
}

export async function completeObjective(objectiveId: number) {
  await clearGateObjective(objectiveId);
  revalidatePath("/", "layout");
}

export async function closeGate(gateId: number, summaryMd: string) {
  await clearGate(gateId, summaryMd);
  revalidatePath("/", "layout");
}

export async function abandonGate(gateId: number) {
  await prisma.gate.update({ where: { id: gateId }, data: { status: "ABANDONED" } });
  revalidatePath("/", "layout");
}

export async function extractArtifact(input: {
  name: string;
  type: string;
  sourceType: string;
  sourceId?: number;
  url?: string;
  tags: string[];
}) {
  const artifact = await prisma.artifact.create({
    data: {
      name: input.name,
      type: input.type,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      url: input.url ?? "",
      tags: JSON.stringify(input.tags),
    },
  });
  await grantXp({
    source: "ARTIFACT",
    refId: artifact.id,
    label: `Extracted: ${artifact.name}`,
    baseXp: ARTIFACT_XP,
  });
  await prisma.systemNotification.create({
    data: { kind: "NOTIFICATION", title: "ARISE", body: `${artifact.name} joins the Shadow Army.` },
  });
  await checkAchievements();
  revalidatePath("/", "layout");
}

export async function deleteArtifact(id: number) {
  await prisma.artifact.delete({ where: { id } });
  revalidatePath("/army");
}
