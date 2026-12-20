import Link from "next/link";
import { prisma } from "@/lib/db";
import { Panel } from "@/components/Panel";
import { GATE_CLEAR_XP } from "@/lib/game/constants";

export const dynamic = "force-dynamic";

const STATUS_COLOR: Record<string, string> = {
  OPEN: "var(--gate)",
  IN_PROGRESS: "var(--gate)",
  CLEARED: "var(--sys-blue)",
  ABANDONED: "var(--text-low)",
};

export default async function GatesPage() {
  const gates = await prisma.gate.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { objectives: true },
  });
  const active = gates.filter((g) => g.status === "OPEN" || g.status === "IN_PROGRESS");
  const past = gates.filter((g) => g.status === "CLEARED" || g.status === "ABANDONED");

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="sys-label text-xl text-bright tracking-widest">[ GATES ]</h1>
        <Link href="/gates/new" className="btn-sys" style={{ borderColor: "var(--gate)", color: "var(--gate)" }}>
          ⬢ Open a Gate
        </Link>
      </div>
      <p className="text-mid text-sm">
        Real client work. Opening a Gate pauses the main Arc track penalty-free — days inside a Gate
        always count as active.
      </p>

      {active.length > 0 && (
        <div className="space-y-3">
          {active.map((g) => (
            <GateCard key={g.id} gate={g} />
          ))}
        </div>
      )}

      {active.length === 0 && (
        <Panel title="NO GATE OPEN">
          <p className="text-mid text-sm">
            When real client work arrives, open a Gate. The System will decompose it into
            session-sized objectives and pay out on clear.
          </p>
        </Panel>
      )}

      {past.length > 0 && (
        <>
          <h2 className="sys-label text-sm text-low mt-8">CLEARED &amp; CLOSED</h2>
          <div className="space-y-3">
            {past.map((g) => (
              <GateCard key={g.id} gate={g} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function GateCard({
  gate,
}: {
  gate: {
    id: number;
    name: string;
    client: string;
    rank: string;
    status: string;
    deadline: Date | null;
    objectives: { status: string }[];
  };
}) {
  const done = gate.objectives.filter((o) => o.status === "DONE").length;
  const total = gate.objectives.length;
  const color = STATUS_COLOR[gate.status] ?? "var(--sys-blue)";
  return (
    <Link href={`/gates/${gate.id}`} className="block">
      <div
        className={`panel p-4 ${gate.status === "IN_PROGRESS" ? "panel-active" : ""} ${
          gate.status === "ABANDONED" ? "opacity-50" : ""
        }`}
        style={{ borderColor: color }}
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="sys-label text-xs" style={{ color }}>
              ⬢ {gate.rank}-RANK · {gate.status.replace("_", " ")}
            </div>
            <div className="font-system font-semibold text-lg text-hi">{gate.name}</div>
            <div className="text-mid text-sm">{gate.client}</div>
          </div>
          <div className="text-right text-xs text-low tabular-nums">
            <div>
              {done}/{total} objectives
            </div>
            <div className="mt-1">{GATE_CLEAR_XP[gate.rank] ?? 300} XP on clear</div>
            {gate.deadline && (
              <div className="mt-1">Due {new Date(gate.deadline).toLocaleDateString()}</div>
            )}
          </div>
        </div>
        {total > 0 && (
          <div className="xp-bar mt-3">
            <div
              className="h-full"
              style={{ width: `${(done / total) * 100}%`, background: color }}
            />
          </div>
        )}
      </div>
    </Link>
  );
}
