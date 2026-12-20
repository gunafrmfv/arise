import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Panel } from "@/components/Panel";
import { EpisodeSection } from "./EpisodeSection";

export const dynamic = "force-dynamic";

export default async function ArcView({ params }: { params: { number: string } }) {
  const num = parseInt(params.number, 10);
  const arc = await prisma.arc.findUnique({
    where: { number: num },
    include: {
      episodes: {
        orderBy: { order: "asc" },
        include: {
          theoryItems: true,
          quests: { orderBy: { order: "asc" } },
        },
      },
      quests: { where: { type: { in: ["BOSS", "RANKUP"] } }, orderBy: { order: "asc" } },
    },
  });
  if (!arc) notFound();

  const stats = JSON.parse(arc.stats) as string[];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div>
        <Link href="/world" className="text-low text-xs sys-label hover:text-mid">
          ← World Map
        </Link>
        <h1 className="font-system font-bold text-2xl text-hi mt-2">
          ARC {arc.number} — {arc.name}
        </h1>
        <p className="text-mid mt-1">{arc.purpose}</p>
        <div className="sys-label text-xs text-sys mt-2">
          STATS: {stats.join(" · ")} · {arc.status}
        </div>
      </div>

      {arc.episodes.map((ep, i) => (
        <EpisodeSection
          key={ep.id}
          index={i}
          episode={{
            id: ep.id,
            name: ep.name,
            lore: ep.lore,
            status: ep.status,
            examples: JSON.parse(ep.examples ?? "[]"),
            reflectionDone: ep.reflectionDone,
            knowledgeCheckDone: ep.knowledgeCheckDone,
            theoryItems: ep.theoryItems.map((t) => ({
              id: t.id,
              title: t.title,
              checked: t.checked,
              note: t.note,
            })),
            quests: ep.quests.map((q) => ({
              id: q.id,
              type: q.type,
              name: q.name,
              status: q.status,
              xp: q.xp,
              estMinutes: q.estMinutes,
              criticReview: q.criticReview,
            })),
          }}
        />
      ))}

      {arc.quests.map((boss) => (
        <Panel
          key={boss.id}
          title={boss.type === "BOSS" ? "ARC BOSS BATTLE" : "RANK-UP EVALUATION"}
          active={boss.status === "AVAILABLE" || boss.status === "IN_PROGRESS"}
        >
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="font-system font-semibold text-xl text-hi">
                <span className="text-sys">◆</span> {boss.name}
              </div>
              <div className="text-mid text-sm mt-1 max-w-xl">{boss.brief}</div>
              <div className="text-low text-xs mt-2 tabular-nums">
                {boss.xp} XP · Critic review · rationale required · {boss.status}
              </div>
            </div>
            {boss.status !== "LOCKED" && (
              <Link href={`/quest/${boss.id}`} className="btn-sys">
                {boss.status === "CLEARED" ? "Review" : "Challenge"}
              </Link>
            )}
          </div>
        </Panel>
      ))}
    </div>
  );
}
