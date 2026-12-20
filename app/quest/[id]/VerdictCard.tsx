"use client";

import { useState } from "react";

interface Criterion {
  name: string;
  stat?: string;
  score: number;
  comment: string;
}

interface VerdictPayload {
  verdict: string;
  overall_score: number;
  criteria?: Criterion[];
  strengths?: string[];
  violations?: string[];
  required_fixes?: string[];
  verdict_statement?: string;
  study_pointers?: string[];
}

const VERDICT_COLOR: Record<string, string> = {
  APPROVED: "var(--approve)",
  REVISION_REQUIRED: "var(--revise)",
  REJECTED: "var(--reject)",
};

export function VerdictCard({
  attempt,
  verdict,
  overallScore,
  payload,
}: {
  attempt: number;
  verdict: string;
  overallScore: number;
  payload: string;
}) {
  const [open, setOpen] = useState(attempt > 0 && verdict !== "APPROVED");
  let data: VerdictPayload | null = null;
  try {
    data = JSON.parse(payload);
  } catch {
    /* legacy/unparseable payload — render header only */
  }
  const color = VERDICT_COLOR[verdict] ?? "var(--sys-blue)";

  return (
    <section className="panel p-4" style={{ borderColor: color }}>
      <button className="w-full flex items-center justify-between" onClick={() => setOpen(!open)}>
        <div className="flex items-center gap-3">
          <span className="sys-label text-sm" style={{ color }}>
            [ {verdict.replace("_", " ")} ]
          </span>
          <span className="text-low text-xs">Attempt {attempt}</span>
        </div>
        <span className="font-system font-bold text-xl tabular-nums" style={{ color }}>
          {overallScore}/100
        </span>
      </button>

      {open && data && (
        <div className="mt-4 space-y-4 text-sm">
          {data.verdict_statement && (
            <p className="font-system text-hi italic border-l-2 pl-3" style={{ borderColor: color }}>
              “{data.verdict_statement}”
            </p>
          )}

          {data.criteria && data.criteria.length > 0 && (
            <div className="space-y-2">
              {data.criteria.map((c, i) => (
                <div key={i}>
                  <div className="flex justify-between text-xs mb-0.5">
                    <span className="text-mid">
                      {c.name}
                      {c.stat ? ` · ${c.stat}` : ""}
                    </span>
                    <span className="text-hi tabular-nums">{c.score}/10</span>
                  </div>
                  <div className="xp-bar" style={{ height: 4 }}>
                    <div
                      className="h-full"
                      style={{
                        width: `${c.score * 10}%`,
                        background: c.score >= 6 ? "var(--sys-blue)" : "var(--reject)",
                      }}
                    />
                  </div>
                  {c.comment && <p className="text-low text-xs mt-1">{c.comment}</p>}
                </div>
              ))}
            </div>
          )}

          {data.strengths && data.strengths.length > 0 && (
            <div>
              <div className="sys-label text-xs text-sys mb-1">STRENGTHS</div>
              <ul className="list-disc pl-5 text-mid space-y-0.5">
                {data.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {data.violations && data.violations.length > 0 && (
            <div>
              <div className="sys-label text-xs mb-1" style={{ color: "var(--reject)" }}>
                VIOLATIONS
              </div>
              <ul className="list-disc pl-5 text-mid space-y-0.5">
                {data.violations.map((v, i) => (
                  <li key={i}>{v}</li>
                ))}
              </ul>
            </div>
          )}

          {data.required_fixes && data.required_fixes.length > 0 && (
            <div>
              <div className="sys-label text-xs mb-1" style={{ color: "var(--revise)" }}>
                REQUIRED FIXES
              </div>
              <ol className="list-decimal pl-5 text-mid space-y-0.5">
                {data.required_fixes.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ol>
            </div>
          )}

          {data.study_pointers && data.study_pointers.length > 0 && (
            <div>
              <div className="sys-label text-xs text-sys mb-1">STUDY POINTERS</div>
              <div className="text-mid">{data.study_pointers.join(" · ")}</div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
