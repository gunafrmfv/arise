"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  toggleTheoryItem,
  saveTheoryNote,
  completeKnowledgeCheck,
  saveReflection,
} from "@/lib/actions";

interface TheoryItem {
  id: number;
  title: string;
  checked: boolean;
  note: string;
}
interface QuestRow {
  id: number;
  type: string;
  name: string;
  status: string;
  xp: number;
  estMinutes: number;
  criticReview: boolean;
}
interface EpisodeData {
  id: number;
  name: string;
  lore: string;
  status: string;
  examples: string[];
  reflectionDone: boolean;
  knowledgeCheckDone: boolean;
  theoryItems: TheoryItem[];
  quests: QuestRow[];
}

const STATUS_BADGE: Record<string, string> = {
  LOCKED: "text-low",
  AVAILABLE: "text-sys",
  IN_PROGRESS: "text-bright",
  SUBMITTED: "text-revise",
  CLEARED: "text-sys",
};

export function EpisodeSection({ episode, index }: { episode: EpisodeData; index: number }) {
  const locked = episode.status === "LOCKED";
  const [open, setOpen] = useState(episode.status === "ACTIVE");
  const [pending, startTransition] = useTransition();
  const [reflection, setReflection] = useState("");
  const [knowledge, setKnowledge] = useState("");
  const [noteFor, setNoteFor] = useState<number | null>(null);
  const [noteText, setNoteText] = useState("");

  return (
    <section className={`panel p-4 ${locked ? "opacity-40" : ""} ${episode.status === "ACTIVE" ? "panel-active" : ""}`}>
      <button
        className="w-full text-left flex items-center justify-between"
        onClick={() => !locked && setOpen(!open)}
        disabled={locked}
      >
        <div>
          <span className="sys-label text-xs text-low">
            EPISODE {index + 1} · {episode.status}
          </span>
          <div className="font-system font-semibold text-lg text-hi">{episode.name}</div>
        </div>
        <span className="text-low">{locked ? "🔗" : open ? "▾" : "▸"}</span>
      </button>

      {open && !locked && (
        <div className="mt-4 space-y-4">
          {/* 1. Lore */}
          {episode.lore && (
            <p className="text-mid text-sm italic border-l-2 pl-3" style={{ borderColor: "var(--sys-deep)" }}>
              {episode.lore}
            </p>
          )}

          {/* 2. Theory */}
          {episode.theoryItems.length > 0 && (
            <div>
              <div className="sys-label text-xs text-sys mb-2">THEORY — study externally</div>
              <ul className="space-y-1">
                {episode.theoryItems.map((t) => (
                  <li key={t.id} className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={t.checked}
                      onChange={() => startTransition(() => toggleTheoryItem(t.id))}
                      className="mt-1 accent-[var(--sys-blue)] w-auto"
                    />
                    <div className="flex-1">
                      <span className={t.checked ? "text-hi" : "text-mid"}>{t.title}</span>
                      {t.note && noteFor !== t.id && (
                        <p className="text-low text-xs mt-0.5">{t.note}</p>
                      )}
                      {noteFor === t.id ? (
                        <div className="flex gap-2 mt-1">
                          <input
                            value={noteText}
                            onChange={(e) => setNoteText(e.target.value)}
                            placeholder="Annotation…"
                            className="text-xs py-1"
                          />
                          <button
                            className="btn-sys text-xs"
                            onClick={() =>
                              startTransition(() => {
                                saveTheoryNote(t.id, noteText);
                                setNoteFor(null);
                              })
                            }
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <button
                          className="text-low text-xs hover:text-mid ml-2"
                          onClick={() => {
                            setNoteFor(t.id);
                            setNoteText(t.note);
                          }}
                        >
                          {t.note ? "edit note" : "+ note"}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 3. Examples */}
          {episode.examples.length > 0 && (
            <div>
              <div className="sys-label text-xs text-sys mb-1">EXAMPLES — dissect externally</div>
              <div className="text-mid text-sm">{episode.examples.join(" · ")}</div>
            </div>
          )}

          {/* 4-6. Quests */}
          <div>
            <div className="sys-label text-xs text-sys mb-2">QUESTS</div>
            <div className="space-y-2">
              {episode.quests.map((q) => (
                <div key={q.id} className="flex items-center justify-between gap-3 bg-abyss border border-edge p-3">
                  <div>
                    <span className={`sys-label text-[10px] ${STATUS_BADGE[q.status] ?? "text-low"}`}>
                      {q.type.replace("_", " ")} · {q.status}
                    </span>
                    <div className="text-hi text-sm">{q.name}</div>
                    <div className="text-low text-xs tabular-nums">
                      ~{q.estMinutes}m · {q.xp} XP{q.criticReview ? " · Critic" : ""}
                    </div>
                  </div>
                  {q.status !== "LOCKED" && (
                    <Link href={`/quest/${q.id}`} className="btn-sys text-xs whitespace-nowrap">
                      {q.status === "CLEARED" ? "Review" : "Open"}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 7. Reflection */}
          <div>
            <div className="sys-label text-xs text-sys mb-1">
              REFLECTION {episode.reflectionDone ? "— RECORDED ✦" : "— required to close the episode"}
            </div>
            {!episode.reflectionDone && (
              <div className="space-y-2">
                <textarea
                  rows={3}
                  value={reflection}
                  onChange={(e) => setReflection(e.target.value)}
                  placeholder="What did this episode change about how you think? Written to the Codex."
                  className="text-sm"
                />
                <button
                  className="btn-sys text-xs"
                  disabled={pending || !reflection.trim()}
                  onClick={() =>
                    startTransition(() => saveReflection(episode.id, "", reflection))
                  }
                >
                  Commit to Codex
                </button>
              </div>
            )}
          </div>

          {/* 8. Knowledge check */}
          <div>
            <div className="sys-label text-xs text-sys mb-1">
              KNOWLEDGE CHECK {episode.knowledgeCheckDone ? "— PASSED ✦ (+25 XP)" : "— honest mode, 25 XP"}
            </div>
            {!episode.knowledgeCheckDone && (
              <div className="space-y-2">
                <textarea
                  rows={3}
                  value={knowledge}
                  onChange={(e) => setKnowledge(e.target.value)}
                  placeholder="Explain this episode's core concept in your own words. Self-marked. The System trusts you — don't make it regret that."
                  className="text-sm"
                />
                <button
                  className="btn-sys text-xs"
                  disabled={pending || !knowledge.trim()}
                  onClick={() =>
                    startTransition(() => completeKnowledgeCheck(episode.id, knowledge))
                  }
                >
                  Submit (self-marked)
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
