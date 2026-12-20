"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { proposeObjectives, createGate } from "@/lib/gate-actions";
import { GATE_RANKS, GATE_RANK_HINTS } from "@/lib/game/gate-constants";

interface Objective {
  name: string;
  estMinutes: number;
}

export function NewGateForm() {
  const [name, setName] = useState("");
  const [client, setClient] = useState("");
  const [rank, setRank] = useState("C");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [objectives, setObjectives] = useState<Objective[]>([]);
  const [decomposing, setDecomposing] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  async function decompose() {
    setError("");
    if (!name.trim() || !description.trim()) {
      setError("Name and description are required before decomposition.");
      return;
    }
    setDecomposing(true);
    const res = await proposeObjectives({ name, client, rank, description, deadline });
    setDecomposing(false);
    if (res.error) setError(res.error);
    else if (res.objectives) {
      setObjectives(res.objectives.map((o) => ({ name: o, estMinutes: 120 })));
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <Link href="/gates" className="text-low text-xs sys-label hover:text-mid">
        ← Gates
      </Link>
      <h1 className="sys-label text-xl tracking-widest" style={{ color: "var(--gate)" }}>
        [ OPEN A GATE ]
      </h1>

      <section className="panel p-4 space-y-3">
        <div>
          <label className="sys-label text-xs text-low">GATE NAME</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Example project title" />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="sys-label text-xs text-low">CLIENT (NPC)</label>
            <input value={client} onChange={(e) => setClient(e.target.value)} placeholder="Example client" />
          </div>
          <div>
            <label className="sys-label text-xs text-low">DEADLINE</label>
            <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="sys-label text-xs text-low">RANK — self-assessed</label>
          <div className="flex gap-2 mt-1 flex-wrap">
            {GATE_RANKS.map((r) => (
              <button
                key={r}
                onClick={() => setRank(r)}
                className="btn-sys text-xs"
                style={
                  rank === r
                    ? { background: "var(--gate)", color: "var(--void)", borderColor: "var(--gate)" }
                    : { borderColor: "var(--gate)", color: "var(--gate)" }
                }
              >
                {r}
              </button>
            ))}
          </div>
          <p className="text-low text-xs mt-1">{GATE_RANK_HINTS[rank]}</p>
        </div>
        <div>
          <label className="sys-label text-xs text-low">DESCRIPTION</label>
          <textarea
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the project goal, audience, and key constraints."
            className="text-sm"
          />
        </div>
        <button
          className="btn-sys"
          onClick={decompose}
          disabled={decomposing}
          style={{ borderColor: "var(--gate)", color: "var(--gate)" }}
        >
          {decomposing ? "Decomposing…" : "Decompose into objectives"}
        </button>
        {error && (
          <p className="text-sm" style={{ color: "var(--reject)" }}>
            {error}
          </p>
        )}
      </section>

      <section className="panel p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="sys-label text-xs" style={{ color: "var(--gate)" }}>
            [ OBJECTIVES — edit before confirming ]
          </h2>
          <button
            className="btn-sys text-xs"
            onClick={() => setObjectives([...objectives, { name: "", estMinutes: 120 }])}
          >
            + Add
          </button>
        </div>
        {objectives.length === 0 && (
          <p className="text-mid text-sm">
            No objectives yet. Decompose above, or add them manually.
          </p>
        )}
        <div className="space-y-2">
          {objectives.map((o, i) => (
            <div key={i} className="flex gap-2 items-center">
              <span className="text-low text-xs w-6 tabular-nums">{i + 1}.</span>
              <input
                value={o.name}
                onChange={(e) => {
                  const next = [...objectives];
                  next[i] = { ...next[i], name: e.target.value };
                  setObjectives(next);
                }}
                className="text-sm"
              />
              <input
                type="number"
                value={o.estMinutes}
                onChange={(e) => {
                  const next = [...objectives];
                  next[i] = { ...next[i], estMinutes: parseInt(e.target.value || "0", 10) };
                  setObjectives(next);
                }}
                className="text-sm w-20 shrink-0"
              />
              <button
                className="text-low hover:text-[var(--reject)] text-xs shrink-0"
                onClick={() => setObjectives(objectives.filter((_, j) => j !== i))}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </section>

      <button
        className="btn-sys btn-sys-confirm px-8"
        disabled={pending || !name.trim() || objectives.filter((o) => o.name.trim()).length === 0}
        onClick={() =>
          startTransition(() =>
            createGate({
              name,
              client,
              rank,
              description,
              deadline: deadline || undefined,
              objectives: objectives.filter((o) => o.name.trim()),
            })
          )
        }
      >
        Confirm — open the Gate
      </button>
    </div>
  );
}
