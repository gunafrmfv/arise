import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Panel } from "@/components/Panel";
import { SubmitPanel } from "./SubmitPanel";
import { VerdictCard } from "./VerdictCard";

export const dynamic = "force-dynamic";

export default async function QuestView({ params }: { params: { id: string } }) {
  const id = parseInt(params.id, 10);
  const quest = await prisma.quest.findUnique({
    where: { id },
    include: {
      arc: true,
      episode: true,
      submissions: { orderBy: { attempt: "desc" }, include: { review: true } },
    },
  });
  if (!quest) notFound();

  const criteria = JSON.parse(quest.criteria ?? "[]") as string[];
  const latest = quest.submissions[0];
  const attempt = (latest?.attempt ?? 0) + 1;
  const rationaleRequired = ["MINI_BOSS", "BOSS", "RANKUP"].includes(quest.type);

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <Link href={`/arc/${quest.arc.number}`} className="text-low text-xs sys-label hover:text-mid">
          ← Arc {quest.arc.number} — {quest.arc.name}
        </Link>
        <div className="sys-label text-xs text-low mt-2">
          {quest.type.replace("_", " ")} · {quest.status} ·{" "}
          <span className="tabular-nums">~{quest.estMinutes} min · {quest.xp} XP</span>
          {quest.criticReview ? " · Critic review" : " · self-marked"}
          {rationaleRequired ? " · rationale required" : ""}
        </div>
        <h1 className="font-system font-bold text-2xl text-hi mt-1">{quest.name}</h1>
      </div>

      <Panel title="BRIEF">
        <p className="text-mid whitespace-pre-wrap">{quest.brief}</p>
        {quest.deliverable && (
          <>
            <div className="sys-label text-xs text-sys mt-4 mb-1">DELIVERABLE</div>
            <p className="text-mid text-sm">{quest.deliverable}</p>
          </>
        )}
        {criteria.length > 0 && (
          <>
            <div className="sys-label text-xs text-sys mt-4 mb-1">ACCEPTANCE CRITERIA</div>
            <ul className="list-disc pl-5 text-mid text-sm space-y-1">
              {criteria.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </>
        )}
      </Panel>

      {/* Prior verdicts */}
      {quest.submissions
        .filter((s) => s.review)
        .map((s) => (
          <VerdictCard
            key={s.id}
            attempt={s.attempt}
            verdict={s.review!.verdict}
            overallScore={s.review!.overallScore}
            payload={s.review!.payload}
          />
        ))}

      {quest.status !== "CLEARED" && quest.status !== "LOCKED" && (
        <SubmitPanel
          questId={quest.id}
          criticReview={quest.criticReview}
          rationaleRequired={rationaleRequired}
          attempt={attempt}
          questType={quest.type}
        />
      )}

      {quest.status === "CLEARED" && (
        <Panel title="QUEST CLEARED">
          <p className="text-sys sys-label">
            Cleared {quest.clearedAt ? new Date(quest.clearedAt).toLocaleDateString() : ""}. The
            System has recorded it.
          </p>
        </Panel>
      )}
    </div>
  );
}
