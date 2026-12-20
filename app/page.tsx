import Link from "next/link";
import { prisma } from "@/lib/db";
import { getPlayer, getStats } from "@/lib/game/xp";
import { getGraceStatus, getStreak } from "@/lib/game/activity";
import { getTodaysQuest, rankUpAvailable } from "@/lib/game/progression";
import { xpToNext, RANKS, STAT_NAMES, nextRank, type StatCode } from "@/lib/game/constants";
import { Panel } from "@/components/Panel";
import { XPBar } from "@/components/XPBar";
import { StatRadar } from "@/components/StatRadar";
import { SystemNotifications } from "@/components/SystemNotifications";

export const dynamic = "force-dynamic";

export default async function StatusWindow() {
  const player = await getPlayer();
  const stats = await getStats();
  const grace = await getGraceStatus();
  const streak = await getStreak();
  const quest = await getTodaysQuest();
  const openGate = await prisma.gate.findFirst({
    where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
    include: { objectives: { where: { status: "PENDING" }, orderBy: { id: "asc" } } },
  });
  const rankUpReady = await rankUpAvailable();
  const rankUpQuest = rankUpReady
    ? await prisma.quest.findFirst({
        where: { type: "RANKUP", status: { in: ["AVAILABLE", "IN_PROGRESS", "SUBMITTED"] } },
      })
    : null;
  const unseen = await prisma.systemNotification.findMany({
    where: { seen: false },
    orderBy: { createdAt: "asc" },
    take: 10,
  });
  const rankDef = RANKS.find((r) => r.code === player.rank) ?? RANKS[0];

  const lowest = (Object.entries(stats) as [StatCode, number][]).sort(
    (a, b) => a[1] - b[1]
  )[0];

  return (
    <div className="space-y-4">
      <SystemNotifications
        unseen={unseen.map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body }))}
      />

      {rankUpQuest && (
        <Link href={`/quest/${rankUpQuest.id}`} className="block">
          <div className="panel panel-active p-4 text-center" style={{ borderColor: "var(--sys-bright)" }}>
            <div className="sys-label text-xs tracking-[0.2em]" style={{ color: "var(--sys-bright)" }}>
              [ NOTIFICATION ]
            </div>
            <div className="font-system font-bold text-xl text-hi mt-1">CONDITIONS MET.</div>
            <div className="sys-label text-sm text-sys">
              RANK-UP EVALUATION AVAILABLE — {nextRank(player.rank)?.label} ·{" "}
              {nextRank(player.rank)?.title}
            </div>
          </div>
        </Link>
      )}

      {openGate && (
        <Link href={`/gates/${openGate.id}`} className="block">
          <div
            className="panel panel-active p-4"
            style={{ borderColor: "var(--gate)" }}
          >
            <div className="flex items-center gap-3 flex-wrap">
              <span className="sys-label text-sm" style={{ color: "var(--gate)" }}>
                ⬢ GATE OPEN
              </span>
              <span className="text-hi font-system font-semibold">{openGate.name}</span>
              <span className="text-low text-sm">
                [{openGate.rank}-Rank] — main track paused, penalty-free
              </span>
            </div>
            {openGate.objectives[0] && (
              <div className="mt-2 text-sm">
                <span className="sys-label text-xs text-low">NEXT OBJECTIVE </span>
                <span className="text-mid">{openGate.objectives[0].name}</span>
              </div>
            )}
          </div>
        </Link>
      )}

      <div className="grid md:grid-cols-3 gap-4">
        {/* Player card */}
        <Panel title="STATUS" active className="md:col-span-2">
          <div className="flex items-start justify-between flex-wrap gap-4">
            <div>
              <div className="text-3xl font-system font-bold text-hi">{player.name}</div>
              <div className="sys-label text-sys mt-1">
                {rankDef.label} · {player.title}
              </div>
            </div>
            <div className="text-right">
              <div className="sys-label text-xs text-low">LEVEL</div>
              <div className="text-4xl font-system font-bold text-bright tabular-nums">
                {player.level}
              </div>
            </div>
          </div>
          <div className="mt-4">
            <XPBar current={player.levelXp} needed={xpToNext(player.level)} />
          </div>
          <div className="flex gap-6 mt-4 text-sm">
            <div>
              <span className="sys-label text-xs text-low">STREAK </span>
              <span className="text-hi tabular-nums">{streak}d</span>
            </div>
            <div>
              <span className="sys-label text-xs text-low">GRACE </span>
              <span className="text-hi tabular-nums">
                {grace.remaining}/{grace.quota}
              </span>
            </div>
            <div>
              <span className="sys-label text-xs text-low">TOTAL XP </span>
              <span className="text-hi tabular-nums">{player.xp.toLocaleString()}</span>
            </div>
          </div>
        </Panel>

        {/* Stats radar */}
        <Panel title="STATS">
          <StatRadar stats={stats} />
          <div className="grid grid-cols-3 gap-1 text-xs mt-1">
            {(Object.entries(stats) as [StatCode, number][]).map(([code, v]) => (
              <div key={code} className="flex justify-between px-1">
                <span className="text-low">{code}</span>
                <span className="text-hi tabular-nums">{v}</span>
              </div>
            ))}
          </div>
          {lowest && lowest[1] < 100 && (
            <div className="mt-3 text-xs" style={{ color: "var(--revise)" }}>
              <span className="sys-label">WEAKNESS DETECTED:</span> {STAT_NAMES[lowest[0]]} ({lowest[1]})
            </div>
          )}
        </Panel>
      </div>

      {/* Today's quest */}
      <Panel title="TODAY'S QUEST" active={!openGate}>
        {quest ? (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="sys-label text-xs text-low mb-1">
                ARC {quest.arc.number} — {quest.arc.name}
                {quest.episode ? ` · ${quest.episode.name}` : ""} · {quest.type.replace("_", " ")}
              </div>
              <div className="text-xl font-system font-semibold text-hi">{quest.name}</div>
              <div className="text-mid text-sm mt-1 max-w-2xl">{quest.brief}</div>
              <div className="text-low text-xs mt-2 tabular-nums">
                ~{quest.estMinutes} min · {quest.xp} XP{quest.criticReview ? " · Critic review" : ""}
              </div>
            </div>
            <Link href={`/quest/${quest.id}`} className="btn-sys text-lg px-8 py-3">
              Enter
            </Link>
          </div>
        ) : (
          <p className="text-mid">
            No active quest. {openGate ? "The Gate has your attention." : "Check the World Map."}
          </p>
        )}
      </Panel>

      {/* Side quest strip */}
      <SideQuestStrip />
    </div>
  );
}

async function SideQuestStrip() {
  const side = await prisma.quest.findFirst({
    where: { type: "SIDE", status: "AVAILABLE" },
    skip: new Date().getDate() % 7, // rotate deterministically by day
  });
  if (!side) return null;
  return (
    <Panel title="SIDE QUEST — OPTIONAL">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-hi">{side.name}</div>
          <div className="text-low text-xs tabular-nums">
            ~{side.estMinutes} min · {side.xp} XP · marks today active
          </div>
        </div>
        <Link href={`/quest/${side.id}`} className="btn-sys text-sm">
          View
        </Link>
      </div>
    </Panel>
  );
}
