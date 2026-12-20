// Gates: real client work (§4.8). Opening a Gate pauses the main Arc track
// penalty-free; Gate days always count as active. XP flows through the ledger.

import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/db";
import { grantXp } from "./xp";
import { markActiveToday } from "./activity";
import { checkAchievements } from "./achievements";
import { GATE_CLEAR_XP, GATE_OBJECTIVE_XP } from "./constants";

export { GATE_RANKS, GATE_RANK_HINTS } from "./gate-constants";
import { GATE_RANK_HINTS } from "./gate-constants";

/** Ask the model to decompose a Gate into session-sized objectives (§4.8). */
export async function decomposeGate(input: {
  name: string;
  client: string;
  rank: string;
  description: string;
  deadline?: string;
}): Promise<string[]> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set — add it to .env.local to auto-decompose Gates.");
  }
  const client = new Anthropic();
  const setting = await prisma.setting.findUnique({ where: { key: "critic_model" } });
  const model = setting?.value || "claude-sonnet-4-6";

  const response = await client.messages.create({
    model,
    max_tokens: 2048,
    system:
      "You decompose real client design engagements into session-sized objectives for a solo product designer working 2-3 hours per day. Each objective must be completable in ONE session of that length, be concretely worded (a deliverable, not a theme), and be ordered so that earlier objectives unblock later ones. Respond with ONLY a JSON array of strings.",
    messages: [
      {
        role: "user",
        content: `Decompose this engagement into objectives.

Name: ${input.name}
Client: ${input.client}
Self-assessed rank: ${input.rank} (${GATE_RANK_HINTS[input.rank] ?? ""})
${input.deadline ? `Deadline: ${input.deadline}` : ""}

Description:
${input.description}

Return ONLY a JSON array of objective strings. Aim for ${
          { E: "3-5", D: "5-8", C: "8-12", B: "12-18", A: "18-25" }[input.rank] ?? "6-10"
        } objectives.`,
      },
    ],
  });

  const block = response.content.find((b) => b.type === "text");
  const text = block && "text" in block ? block.text : "[]";
  let cleaned = text.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) cleaned = fence[1].trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start === -1 || end === -1) return [];
  try {
    const arr = JSON.parse(cleaned.slice(start, end + 1));
    return Array.isArray(arr) ? arr.filter((s) => typeof s === "string") : [];
  } catch {
    return [];
  }
}

export async function clearGateObjective(objectiveId: number) {
  const obj = await prisma.gateObjective.findUnique({
    where: { id: objectiveId },
    include: { gate: true },
  });
  if (!obj || obj.status === "DONE") return;

  await prisma.gateObjective.update({ where: { id: objectiveId }, data: { status: "DONE" } });
  await grantXp({
    source: "GATE_OBJECTIVE",
    refId: obj.id,
    label: `${obj.gate.name} — ${obj.name}`,
    baseXp: GATE_OBJECTIVE_XP[obj.gate.rank] ?? 50,
  });
  await markActiveToday(`Gate progress: ${obj.gate.name}`);
  await prisma.gate.updateMany({
    where: { id: obj.gateId, status: "OPEN" },
    data: { status: "IN_PROGRESS" },
  });
}

/** Clear the Gate: rank-scaled payout, then prompt artifact extraction. */
export async function clearGate(gateId: number, summaryMd: string) {
  const gate = await prisma.gate.findUnique({ where: { id: gateId } });
  if (!gate || gate.status === "CLEARED") return;

  await prisma.gate.update({
    where: { id: gateId },
    data: { status: "CLEARED", summaryMd, clearedAt: new Date() },
  });

  const result = await grantXp({
    source: "GATE_CLEAR",
    refId: gateId,
    label: `Gate cleared: ${gate.name}`,
    baseXp: GATE_CLEAR_XP[gate.rank] ?? 300,
  });

  await markActiveToday(`Gate cleared: ${gate.name}`);
  await prisma.systemNotification.create({
    data: {
      kind: "GATE",
      title: "GATE CLEARED",
      body: `${gate.name} [${gate.rank}-Rank] — ${result.amount} XP. Extract what you built into the Shadow Army.`,
    },
  });
  await checkAchievements();
  return result;
}
