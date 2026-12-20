import { prisma } from "@/lib/db";
import { Panel } from "@/components/Panel";
import { ActivityCalendar } from "./ActivityCalendar";

export const dynamic = "force-dynamic";

const SOURCE_LABEL: Record<string, string> = {
  QUEST: "Quest",
  SPRINT: "Sprint",
  KNOWLEDGE_CHECK: "Knowledge check",
  MINI_BOSS: "Mini boss",
  BOSS: "Boss battle",
  RANKUP: "Rank-up evaluation",
  GATE_OBJECTIVE: "Gate objective",
  GATE_CLEAR: "Gate cleared",
  SIDE_QUEST: "Side quest",
  ARTIFACT: "Artifact extracted",
  ACHIEVEMENT: "Achievement",
  SYSTEM_PENALTY: "SYSTEM PENALTY",
};

export default async function LedgerPage() {
  const events = await prisma.xpEvent.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const logs = await prisma.dailyLog.findMany({ orderBy: { date: "desc" }, take: 400 });
  const reviews = await prisma.criticReview.aggregate({
    _sum: { tokensUsed: true },
    _count: true,
  });

  const totalEarned = events.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0);
  const totalLost = events.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <h1 className="sys-label text-xl text-bright tracking-widest">[ LEDGER ]</h1>

      <div className="grid sm:grid-cols-3 gap-3">
        <Panel title="EARNED">
          <div className="text-2xl font-system font-bold text-sys tabular-nums">
            +{totalEarned.toLocaleString()}
          </div>
        </Panel>
        <Panel title="PENALTIES">
          <div
            className="text-2xl font-system font-bold tabular-nums"
            style={{ color: totalLost < 0 ? "var(--penalty)" : "var(--text-low)" }}
          >
            {totalLost.toLocaleString()}
          </div>
        </Panel>
        <Panel title="CRITIC REVIEWS">
          <div className="text-2xl font-system font-bold text-hi tabular-nums">{reviews._count}</div>
          <div className="text-low text-xs tabular-nums">
            {(reviews._sum.tokensUsed ?? 0).toLocaleString()} tokens
          </div>
        </Panel>
      </div>

      <Panel title="ACTIVITY">
        <ActivityCalendar
          logs={logs.map((l) => ({
            date: l.date,
            active: l.active,
            graceConsumed: l.graceConsumed,
            penaltyXp: l.penaltyXp,
          }))}
        />
      </Panel>

      <Panel title="XP EVENTS">
        {events.length === 0 ? (
          <p className="text-mid text-sm">No XP events yet.</p>
        ) : (
          <div className="space-y-1">
            {events.map((e) => {
              const isPenalty = e.amount < 0;
              return (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-3 py-1.5 border-b border-edge text-sm last:border-0"
                >
                  <div className="min-w-0">
                    <span
                      className="sys-label text-[10px] mr-2"
                      style={{ color: isPenalty ? "var(--penalty)" : "var(--sys-blue)" }}
                    >
                      {SOURCE_LABEL[e.source] ?? e.source}
                    </span>
                    <span className="text-mid truncate">{e.label}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums">
                    {e.multiplier !== 1 && (
                      <span className="text-low text-xs">×{e.multiplier}</span>
                    )}
                    {e.source === "SYSTEM_PENALTY" && e.amount === 0 ? (
                      <span className="text-low text-xs">absorbed by level floor</span>
                    ) : (
                      <span
                        className="font-system font-semibold"
                        style={{ color: isPenalty ? "var(--penalty)" : "var(--sys-blue)" }}
                      >
                        {e.amount > 0 ? "+" : ""}
                        {e.amount}
                      </span>
                    )}
                    <span className="text-low text-xs w-20 text-right">
                      {new Date(e.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
}
