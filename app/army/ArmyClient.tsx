"use client";

import { useMemo, useState, useTransition } from "react";
import { extractArtifact, deleteArtifact } from "@/lib/gate-actions";
import { ARTIFACT_TYPES, ARTIFACT_TYPE_LABEL } from "@/lib/game/artifacts";

interface Artifact {
  id: number;
  name: string;
  type: string;
  sourceType: string;
  url: string;
  tags: string[];
  createdAt: string;
}

export function ArmyClient({ artifacts }: { artifacts: Artifact[] }) {
  const [filter, setFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState(ARTIFACT_TYPES[0].code as string);
  const [sourceType, setSourceType] = useState("QUEST");
  const [url, setUrl] = useState("");
  const [tags, setTags] = useState("");
  const [pending, startTransition] = useTransition();

  const filtered = useMemo(
    () =>
      artifacts.filter(
        (a) =>
          (!typeFilter || a.type === typeFilter) &&
          (!filter ||
            a.name.toLowerCase().includes(filter.toLowerCase()) ||
            a.tags.some((t) => t.toLowerCase().includes(filter.toLowerCase())))
      ),
    [artifacts, filter, typeFilter]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="sys-label text-xl text-bright tracking-widest">[ SHADOW ARMY ]</h1>
          <p className="text-mid text-sm">
            {artifacts.length} extracted{artifacts.length === 1 ? " artifact" : " artifacts"}. Every
            reusable asset you have ever forged.
          </p>
        </div>
        <button className="btn-sys" onClick={() => setAdding(!adding)}>
          {adding ? "Cancel" : "ARISE — extract"}
        </button>
      </div>

      {adding && (
        <section className="panel panel-active p-4 space-y-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Artifact name" />
          <div className="grid sm:grid-cols-3 gap-2">
            <select value={type} onChange={(e) => setType(e.target.value)} className="text-sm">
              {ARTIFACT_TYPES.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value)}
              className="text-sm"
            >
              <option value="QUEST">From a quest</option>
              <option value="BOSS">From a boss battle</option>
              <option value="GATE">From a Gate</option>
            </select>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Link"
              className="text-sm"
            />
          </div>
          <input
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags, comma-separated"
            className="text-sm"
          />
          <button
            className="btn-sys btn-sys-confirm"
            disabled={pending || !name.trim()}
            onClick={() =>
              startTransition(async () => {
                await extractArtifact({
                  name,
                  type,
                  sourceType,
                  url,
                  tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
                });
                setName("");
                setUrl("");
                setTags("");
                setAdding(false);
              })
            }
          >
            Extract (+40 XP)
          </button>
        </section>
      )}

      <div className="flex gap-2 flex-wrap">
        <input
          placeholder="Search name or tag…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="text-sm max-w-xs"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="text-sm max-w-xs"
        >
          <option value="">All types</option>
          {ARTIFACT_TYPES.map((t) => (
            <option key={t.code} value={t.code}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <section className="panel p-8 text-center">
          <p className="text-mid">
            {artifacts.length === 0
              ? "The Shadow Army is empty. Clear work, then extract what can be reused."
              : "No artifacts match that filter."}
          </p>
        </section>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((a) => (
            <div key={a.id} className="panel p-4 flex flex-col justify-between">
              <div>
                <div className="sys-label text-[10px] text-sys">
                  {ARTIFACT_TYPE_LABEL[a.type] ?? a.type} · {a.sourceType}
                </div>
                <div className="font-system font-semibold text-hi mt-1">{a.name}</div>
                {a.tags.length > 0 && (
                  <div className="text-low text-xs mt-1">{a.tags.join(" · ")}</div>
                )}
              </div>
              <div className="flex items-center justify-between mt-3">
                {a.url ? (
                  <a
                    href={a.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sys text-xs hover:text-bright"
                  >
                    Open ↗
                  </a>
                ) : (
                  <span className="text-low text-xs">
                    {new Date(a.createdAt).toLocaleDateString()}
                  </span>
                )}
                <button
                  className="text-low text-xs hover:text-[var(--reject)]"
                  onClick={() => startTransition(() => deleteArtifact(a.id))}
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
