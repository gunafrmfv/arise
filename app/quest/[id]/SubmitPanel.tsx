"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { selfClearQuest, completeSideQuest } from "@/lib/actions";

export function SubmitPanel({
  questId,
  criticReview,
  rationaleRequired,
  attempt,
  questType,
}: {
  questId: number;
  criticReview: boolean;
  rationaleRequired: boolean;
  attempt: number;
  questType: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [rationale, setRationale] = useState("");
  const [figmaUrl, setFigmaUrl] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);

  async function submitToCritic() {
    setError("");
    if (rationaleRequired && !rationale.trim()) {
      setError("Written rationale is mandatory for this quest type. The Critic judges thinking, not just pixels.");
      return;
    }
    if (!rationale.trim() && !figmaUrl.trim() && files.length === 0) {
      setError("Attach at least one thing: images, a Figma link, or rationale.");
      return;
    }
    setSubmitting(true);
    try {
      const form = new FormData();
      form.set("questId", String(questId));
      form.set("rationaleMd", rationale);
      form.set("figmaUrl", figmaUrl);
      for (const f of files) form.append("files", f);
      const res = await fetch("/api/review", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Review failed.");
      } else {
        router.refresh();
      }
    } catch {
      setError("Review request failed — check your connection and ANTHROPIC_API_KEY.");
    } finally {
      setSubmitting(false);
    }
  }

  function onFiles(list: FileList | null) {
    if (!list) return;
    const accepted = Array.from(list).filter((f) =>
      ["image/png", "image/jpeg", "image/webp", "application/pdf"].includes(f.type)
    );
    setFiles((prev) => [...prev, ...accepted].slice(0, 8));
  }

  if (!criticReview && questType === "SIDE") {
    return (
      <section className="panel p-4">
        <h2 className="sys-label text-xs text-sys mb-3">[ COMPLETE ]</h2>
        <button
          className="btn-sys"
          disabled={pending}
          onClick={() => startTransition(async () => {
            await completeSideQuest(questId);
            router.push("/");
          })}
        >
          Mark complete (+XP, day active)
        </button>
      </section>
    );
  }

  if (!criticReview) {
    return (
      <section className="panel p-4">
        <h2 className="sys-label text-xs text-sys mb-3">[ SELF-CHECK ]</h2>
        <p className="text-mid text-sm mb-3">
          This quest is self-marked. Confirm the acceptance criteria honestly — the System trusts
          you.
        </p>
        {error && <p className="text-sm mb-2" style={{ color: "var(--reject)" }}>{error}</p>}
        <button
          className="btn-sys"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await selfClearQuest(questId);
              if (r?.error) setError(r.error);
              else router.refresh();
            })
          }
        >
          Clear quest
        </button>
      </section>
    );
  }

  return (
    <section className="panel panel-active p-4">
      <h2 className="sys-label text-xs text-sys mb-3">
        [ SUBMIT TO THE CRITIC — ATTEMPT {attempt} ]
      </h2>
      {attempt === 1 && (
        <p className="text-low text-xs mb-3">First-attempt approval pays ×1.5 XP. Approval is rare. Earn it.</p>
      )}

      <div
        className={`border border-dashed p-6 text-center text-sm cursor-pointer transition-colors ${
          dragOver ? "border-[var(--sys-blue)] text-hi" : "border-edge text-low"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          onFiles(e.dataTransfer.files);
        }}
        onClick={() => document.getElementById(`file-input-${questId}`)?.click()}
      >
        Drag & drop PNG / JPG / PDF here, or click to browse (max 8)
        <input
          id={`file-input-${questId}`}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => onFiles(e.target.files)}
        />
      </div>
      {files.length > 0 && (
        <ul className="mt-2 text-xs text-mid space-y-1">
          {files.map((f, i) => (
            <li key={i} className="flex justify-between">
              <span>{f.name}</span>
              <button
                className="text-low hover:text-reject"
                onClick={() => setFiles(files.filter((_, j) => j !== i))}
              >
                remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4">
        <label className="sys-label text-xs text-low">FIGMA LINK</label>
        <input
          value={figmaUrl}
          onChange={(e) => setFigmaUrl(e.target.value)}
          placeholder="https://www.figma.com/design/…?node-id=…"
          className="mt-1 text-sm"
        />
      </div>

      <div className="mt-4">
        <label className="sys-label text-xs text-low">
          WRITTEN RATIONALE {rationaleRequired ? "(MANDATORY)" : "(markdown)"}
        </label>
        <textarea
          rows={8}
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          placeholder="Your thinking: decisions, trade-offs, what you'd do with more time…"
          className="mt-1 text-sm font-mono"
        />
      </div>

      {error && (
        <p className="text-sm mt-3" style={{ color: "var(--reject)" }}>
          {error}
        </p>
      )}

      <p className="text-low text-xs mt-3 tabular-nums">
        Estimated review cost: ~
        {(
          2000 +
          files.filter((f) => f.type !== "application/pdf").length * 1600 +
          files.filter((f) => f.type === "application/pdf").length * 4000 +
          (figmaUrl ? 1600 : 0) +
          Math.ceil(rationale.length / 4)
        ).toLocaleString()}{" "}
        input tokens. Actual usage is logged per review.
      </p>

      <div className="flex items-center gap-4 mt-4">
        <button className="btn-sys btn-sys-confirm px-8" disabled={submitting} onClick={submitToCritic}>
          {submitting ? "The Critic is judging…" : "Submit for judgment"}
        </button>
        {submitting && (
          <span className="text-low text-xs animate-pulse">
            VEX is reviewing your work. This can take a minute.
          </span>
        )}
      </div>
    </section>
  );
}
