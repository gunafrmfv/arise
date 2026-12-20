"use client";

import { useState, useTransition } from "react";
import { completeObjective, closeGate, abandonGate, extractArtifact } from "@/lib/gate-actions";
import { ARTIFACT_TYPES } from "@/lib/game/artifacts";

interface GateData {
  id: number;
  name: string;
  client: string;
  rank: string;
  description: string;
  status: string;
  summaryMd: string;
  deadline: string | null;
  objectives: { id: number; name: string; status: string; estMinutes: number }[];
}

export function GateDetail({ gate }: { gate: GateData }) {
  const [pending, startTransition] = useTransition();
  const [closing, setClosing] = useState(false);
  const [summary, setSummary] = useState(gate.summaryMd);
  const [artifactName, setArtifactName] = useState("");
  const [artifactType, setArtifactType] = useState<string>(ARTIFACT_TYPES[0].code);
  const [artifactUrl, setArtifactUrl] = useState("");

  const done = gate.objectives.filter((o) => o.status === "DONE").length;
  const total = gate.objectives.length;
  const allDone = total > 0 && done === total;
  const isOpen = gate.status === "OPEN" || gate.status === "IN_PROGRESS";

  return (
    <>
      <section className="panel panel-active p-4" style={{ borderColor: "var(--gate)" }}>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="sys-label text-xs" style={{ color: "var(--gate)" }}>
              ⬢ GATE — {gate.rank}-RANK · {gate.status.replace("_", " ")}
            </div>
            <h1 className="font-system font-bold text-2xl text-hi">{gate.name}</h1>
            <div className="text-mid">{gate.client}</div>
          </div>
          <div className="text-right text-xs text-low tabular-nums">
            <div>
              {done}/{total} objectives
            </div>
            {gate.deadline && <div>Due {new Date(gate.deadline).toLocaleDateString()}</div>}
          </div>
        </div>
        {gate.description && (
          <p className="text-mid text-sm mt-3 whitespace-pre-wrap">{gate.description}</p>
        )}
        {isOpen && (
          <p className="text-low text-xs mt-3">
            Main Arc track is paused. Every day this Gate is open counts as active — real work never
            penalizes the journey.
          </p>
        )}
      </section>

      <section className="panel p-4">
        <h2 className="sys-label text-xs mb-3" style={{ color: "var(--gate)" }}>
          [ OBJECTIVES ]
        </h2>
        <div className="space-y-2">
          {gate.objectives.map((o, i) => (
            <div
              key={o.id}
              className="flex items-center justify-between gap-3 bg-abyss border border-edge p-3"
            >
              <div className="flex items-start gap-3">
                <span className="text-low text-xs tabular-nums mt-0.5">{i + 1}.</span>
                <div>
                  <div className={o.status === "DONE" ? "text-low line-through" : "text-hi"}>
                    {o.name}
                  </div>
                  <div className="text-low text-xs tabular-nums">~{o.estMinutes} min</div>
                </div>
              </div>
              {o.status !== "DONE" && isOpen && (
                <button
                  className="btn-sys text-xs whitespace-nowrap"
                  disabled={pending}
                  onClick={() => startTransition(() => completeObjective(o.id))}
                >
                  Clear
                </button>
              )}
            </div>
          ))}
        </div>
        <p className="text-low text-xs mt-3">
          Gate deliverables may be submitted to the Critic before delivery — recommended, not
          required.
        </p>
      </section>

      {isOpen && (
        <section className="panel p-4">
          <h2 className="sys-label text-xs mb-3" style={{ color: "var(--gate)" }}>
            [ CLEAR THE GATE ]
          </h2>
          {!closing ? (
            <div className="flex gap-3 flex-wrap">
              <button
                className="btn-sys"
                style={{ borderColor: "var(--gate)", color: "var(--gate)" }}
                onClick={() => setClosing(true)}
              >
                {allDone ? "Close out this Gate" : `Close early (${done}/${total} done)`}
              </button>
              <button
                className="btn-sys btn-sys-danger text-xs"
                disabled={pending}
                onClick={() => startTransition(() => abandonGate(gate.id))}
              >
                Abandon
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={6}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="What shipped. What you learned. Client feedback."
                className="text-sm"
              />
              <div className="flex gap-2">
                <button
                  className="btn-sys btn-sys-confirm"
                  disabled={pending || !summary.trim()}
                  onClick={() => startTransition(() => closeGate(gate.id, summary))}
                >
                  Confirm — clear the Gate
                </button>
                <button className="btn-sys" onClick={() => setClosing(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {gate.status === "CLEARED" && (
        <>
          <section className="panel p-4">
            <h2 className="sys-label text-xs text-sys mb-2">[ CLOSING SUMMARY ]</h2>
            <p className="text-mid text-sm whitespace-pre-wrap">{gate.summaryMd}</p>
          </section>

          <section className="panel p-4">
            <h2 className="sys-label text-xs text-sys mb-1">[ EXTRACT INTO THE SHADOW ARMY ]</h2>
            <p className="text-low text-xs mb-3">
              Every reusable asset you built here can be extracted. +40 XP each.
            </p>
            <div className="space-y-2">
              <input
                value={artifactName}
                onChange={(e) => setArtifactName(e.target.value)}
                placeholder="Artifact name"
                className="text-sm"
              />
              <div className="flex gap-2 flex-wrap">
                <select
                  value={artifactType}
                  onChange={(e) => setArtifactType(e.target.value)}
                  className="text-sm flex-1 min-w-[180px]"
                >
                  {ARTIFACT_TYPES.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <input
                  value={artifactUrl}
                  onChange={(e) => setArtifactUrl(e.target.value)}
                  placeholder="Link (optional)"
                  className="text-sm flex-1 min-w-[180px]"
                />
              </div>
              <button
                className="btn-sys"
                disabled={pending || !artifactName.trim()}
                onClick={() =>
                  startTransition(async () => {
                    await extractArtifact({
                      name: artifactName,
                      type: artifactType,
                      sourceType: "GATE",
                      sourceId: gate.id,
                      url: artifactUrl,
                      tags: [gate.rank.toLowerCase() + "-gate", gate.client.toLowerCase()],
                    });
                    setArtifactName("");
                    setArtifactUrl("");
                  })
                }
              >
                ARISE — extract artifact
              </button>
            </div>
          </section>
        </>
      )}
    </>
  );
}
