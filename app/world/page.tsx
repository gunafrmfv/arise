import Link from "next/link";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function WorldMap() {
  const arcs = await prisma.arc.findMany({
    orderBy: { number: "asc" },
    include: {
      quests: { where: { type: "BOSS" }, include: { submissions: { include: { review: true } } } },
      _count: { select: { episodes: true } },
    },
  });

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="sys-label text-xl text-bright mb-6 tracking-widest">[ WORLD MAP ]</h1>
      <div className="relative">
        <div
          className="absolute left-6 top-4 bottom-4 w-px"
          style={{ background: "var(--panel-edge)" }}
        />
        <div className="space-y-3">
          {arcs.map((arc) => {
            const boss = arc.quests[0];
            const bossScore = boss?.submissions
              .map((s) => s.review)
              .filter(Boolean)
              .sort((a, b) => (b?.overallScore ?? 0) - (a?.overallScore ?? 0))[0];
            const locked = arc.status === "LOCKED";
            const cleared = arc.status === "CLEARED";
            // The node marker sits OUTSIDE the panel — .panel uses clip-path,
            // which would clip any child positioned beyond its bounds.
            const inner = (
              <div className={`relative transition-opacity ${locked ? "opacity-40" : ""}`}>
                <span
                  className="absolute left-[10px] top-1/2 -translate-y-1/2 w-3.5 h-3.5 rotate-45 border z-10"
                  style={{
                    borderColor: cleared
                      ? "var(--sys-blue)"
                      : locked
                        ? "var(--text-low)"
                        : "var(--sys-bright)",
                    background: cleared ? "var(--sys-blue)" : "var(--void)",
                  }}
                />
                <div
                  className={`panel p-4 ml-12 ${arc.status === "ACTIVE" ? "panel-active" : ""}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="sys-label text-xs text-low">
                        ARC {arc.number}
                        {locked && " · LOCKED"}
                        {cleared && " · CLEARED"}
                        {arc.status === "ACTIVE" && " · ACTIVE"}
                      </div>
                      <div className="font-system font-semibold text-lg text-hi">{arc.name}</div>
                      <div className="text-mid text-sm">{arc.purpose}</div>
                    </div>
                    <div className="text-right text-xs text-low shrink-0 w-40">
                      <div className="tabular-nums">{arc._count.episodes} episodes</div>
                      {boss && (
                        <div className="mt-1 text-mid">
                          <span style={{ color: "var(--sys-deep)" }}>◆</span> {boss.name}
                        </div>
                      )}
                      {cleared && bossScore && (
                        <div className="text-sys mt-1 tabular-nums">
                          Verdict {bossScore.overallScore}/100
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
            return locked ? (
              <div key={arc.id}>{inner}</div>
            ) : (
              <Link key={arc.id} href={`/arc/${arc.number}`} className="block">
                {inner}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
