// The Critic review pipeline (§5.3): build request → call the model →
// parse JSON verdict (one retry) → persist → apply XP/stat effects.

import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/db";
import { CRITIC_SYSTEM_PROMPT, VERDICT_SCHEMA_REMINDER, getStandingOrders } from "./prompt";
import { clearQuest } from "@/lib/game/progression";
import { grantStatBonus } from "@/lib/game/xp";
import { markActiveToday } from "@/lib/game/activity";
import { STATS, type StatCode } from "@/lib/game/constants";

export interface VerdictJson {
  verdict: "APPROVED" | "REVISION_REQUIRED" | "REJECTED";
  overall_score: number;
  criteria: { name: string; stat?: string; score: number; comment: string }[];
  strengths: string[];
  violations: string[];
  required_fixes: string[];
  verdict_statement: string;
  study_pointers: string[];
}

type ContentBlock = Anthropic.ContentBlockParam;
type ImageMediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

async function getCriticModel(): Promise<string> {
  const s = await prisma.setting.findUnique({ where: { key: "critic_model" } });
  return s?.value || "claude-sonnet-4-6";
}

async function getCriticName(): Promise<string> {
  const s = await prisma.setting.findUnique({ where: { key: "critic_name" } });
  return s?.value || "VEX";
}

function parseVerdict(text: string): VerdictJson | null {
  // Strip code fences if the model added them despite instructions
  let cleaned = text.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) cleaned = fence[1].trim();
  // Grab the outermost JSON object if there's surrounding prose
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    const obj = JSON.parse(cleaned.slice(start, end + 1));
    if (!obj.verdict || typeof obj.overall_score !== "number") return null;
    return obj as VerdictJson;
  } catch {
    return null;
  }
}

export interface ReviewInput {
  questId?: number;
  /** Inline context for non-quest reviews (e.g. Gate objectives). */
  inlineContext?: {
    name: string;
    type: string;
    brief: string;
    deliverable?: string;
    criteria?: string[];
    arcLabel: string;
  };
  attempt: number;
  rationaleMd: string;
  figmaUrl: string;
  images: { mediaType: string; data: Buffer }[];
  pdfs: Buffer[];
}

export async function runReview(input: ReviewInput): Promise<{
  verdict: VerdictJson;
  tokensUsed: number;
}> {
  let quest: {
    name: string;
    type: string;
    brief: string;
    deliverable: string;
    criteria: string;
    arc: { number: number | string; name: string };
  };
  if (input.questId) {
    const q = await prisma.quest.findUnique({
      where: { id: input.questId },
      include: { arc: true },
    });
    if (!q) throw new Error("Quest not found");
    quest = q;
  } else if (input.inlineContext) {
    const c = input.inlineContext;
    quest = {
      name: c.name,
      type: c.type,
      brief: c.brief,
      deliverable: c.deliverable ?? "",
      criteria: JSON.stringify(c.criteria ?? []),
      arc: { number: "—", name: c.arcLabel },
    };
  } else {
    throw new Error("runReview needs a questId or inlineContext");
  }

  const criteria = JSON.parse(quest.criteria ?? "[]") as string[];
  const criticName = await getCriticName();
  const standingOrders = getStandingOrders();

  const rubricByType: Record<string, string> = {
    PRACTICE: "Rubric: judge fit-to-brief, depth of thinking, and craft of the deliverable.",
    REVERSE_ENG:
      "Rubric: judge observational accuracy, analytical depth (causes not descriptions), and honesty of evidence.",
    SPRINT:
      "Rubric: judge the sampled frames for structural clarity, hierarchy without color, and range across the sprint's domain.",
    MINI_BOSS:
      "Rubric: a realistic constrained challenge. Judge execution AND the mandatory rationale. Both must clear the bar.",
    BOSS: "Rubric: an Arc Boss Battle. The full production bar applies. Rationale is mandatory and judged as thinking.",
    RANKUP:
      "Rubric: a Rank-Up Evaluation. Judge against the capability bar of the target rank across ALL its arcs. Approval promotes the Player — be certain.",
    SIDE: "Rubric: a small pattern-recognition exercise.",
  };

  const content: ContentBlock[] = [];

  const context = `# Review Context

Quest: ${quest.name}
Type: ${quest.type}
Arc: ${quest.arc.number} — ${quest.arc.name}
Attempt: ${input.attempt}

## Brief
${quest.brief}

## Expected deliverable
${quest.deliverable || "(as described in brief)"}

## Acceptance criteria (ALL must be demonstrably met for approval)
${criteria.map((c, i) => `${i + 1}. ${c}`).join("\n")}

${rubricByType[quest.type] ?? ""}

## Standing orders from the Player
${standingOrders}

You are ${criticName}.`;

  content.push({ type: "text", text: context });

  for (const img of input.images) {
    content.push({
      type: "image",
      source: {
        type: "base64",
        media_type: img.mediaType as ImageMediaType,
        data: img.data.toString("base64"),
      },
    });
  }
  for (const pdf of input.pdfs) {
    content.push({
      type: "document",
      source: { type: "base64", media_type: "application/pdf", data: pdf.toString("base64") },
    });
  }

  if (input.rationaleMd.trim()) {
    content.push({
      type: "text",
      text: `## Player's written rationale\n\n${input.rationaleMd}`,
    });
  }

  content.push({ type: "text", text: VERDICT_SCHEMA_REMINDER });

  const client = new Anthropic();
  const model = await getCriticModel();

  let tokensUsed = 0;

  async function callOnce(extraReminder = false): Promise<string> {
    const finalContent = extraReminder
      ? [...content, { type: "text" as const, text: "REMINDER: Respond with the raw JSON object ONLY. No prose, no fences." }]
      : content;
    const response = await client.messages.create({
      model,
      max_tokens: 4096,
      system: CRITIC_SYSTEM_PROMPT,
      messages: [{ role: "user", content: finalContent }],
    });
    tokensUsed += response.usage.input_tokens + response.usage.output_tokens;
    const textBlock = response.content.find((b) => b.type === "text");
    return textBlock && "text" in textBlock ? textBlock.text : "";
  }

  let verdict = parseVerdict(await callOnce());
  if (!verdict) {
    verdict = parseVerdict(await callOnce(true));
  }
  if (!verdict) {
    throw new Error("The Critic returned an unparseable verdict twice. Try resubmitting.");
  }

  return { verdict, tokensUsed };
}

/** Persist verdict + apply XP/stat/status effects. */
export async function applyVerdict(
  submissionId: number,
  questId: number,
  attempt: number,
  verdict: VerdictJson,
  tokensUsed: number
) {
  await prisma.criticReview.create({
    data: {
      submissionId,
      verdict: verdict.verdict,
      overallScore: Math.round(verdict.overall_score),
      payload: JSON.stringify(verdict),
      tokensUsed,
    },
  });

  // Submitting to the Critic marks the day active regardless of outcome (§4.4)
  await markActiveToday("Submitted work to the Critic");

  const quest = await prisma.quest.findUnique({ where: { id: questId } });
  if (!quest) return;

  if (verdict.verdict === "APPROVED") {
    // Boss-tier criterion bonuses: score >= 8 on a stat-mapped criterion → +2 (§4.3)
    if (["BOSS", "MINI_BOSS", "RANKUP"].includes(quest.type)) {
      for (const c of verdict.criteria ?? []) {
        const stat = (c.stat ?? "").toUpperCase();
        if (c.score >= 8 && (STATS as readonly string[]).includes(stat)) {
          await grantStatBonus(stat as StatCode, 2);
        }
      }
    }
    await clearQuest(questId, attempt, true);
  } else if (verdict.verdict === "REVISION_REQUIRED") {
    await prisma.quest.update({ where: { id: questId }, data: { status: "IN_PROGRESS" } });
    await prisma.systemNotification.create({
      data: {
        kind: "NOTIFICATION",
        title: "REVISION REQUIRED",
        body: `${quest.name} — ${verdict.verdict_statement ?? "Fix and resubmit."}`,
      },
    });
  } else {
    await prisma.quest.update({ where: { id: questId }, data: { status: "IN_PROGRESS" } });
    await prisma.systemNotification.create({
      data: {
        kind: "NOTIFICATION",
        title: "REJECTED",
        body: `${quest.name} — ${verdict.verdict_statement ?? "Start over. The quest remains."}`,
      },
    });
  }
}
