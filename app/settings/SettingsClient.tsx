"use client";

import { useState, useTransition } from "react";
import { saveSettings } from "@/lib/settings-actions";

export function SettingsClient(props: {
  graceDays: number;
  criticName: string;
  criticModel: string;
  playerName: string;
  hasAnthropicKey: boolean;
  hasFigmaToken: boolean;
}) {
  const [graceDays, setGraceDays] = useState(props.graceDays);
  const [criticName, setCriticName] = useState(props.criticName);
  const [criticModel, setCriticModel] = useState(props.criticModel);
  const [playerName, setPlayerName] = useState(props.playerName);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <h1 className="sys-label text-xl text-bright tracking-widest">[ SETTINGS ]</h1>

      <section className="panel p-4 space-y-4">
        <div>
          <label className="sys-label text-xs text-low">PLAYER NAME</label>
          <input value={playerName} onChange={(e) => setPlayerName(e.target.value)} />
        </div>

        <div>
          <label className="sys-label text-xs text-low">
            GRACE DAYS PER MONTH — {graceDays}
          </label>
          <input
            type="range"
            min={5}
            max={10}
            value={graceDays}
            onChange={(e) => setGraceDays(parseInt(e.target.value, 10))}
            className="accent-[var(--sys-blue)]"
          />
          <p className="text-low text-xs">
            Inactive days consume a grace day. Once exhausted, each further inactive day deducts 1%
            of current-level progress XP (minimum 25). Unused grace does not roll over. Ranks are
            never lost.
          </p>
        </div>

        <div>
          <label className="sys-label text-xs text-low">CRITIC NAME</label>
          <input value={criticName} onChange={(e) => setCriticName(e.target.value)} />
        </div>

        <div>
          <label className="sys-label text-xs text-low">CRITIC MODEL</label>
          <input value={criticModel} onChange={(e) => setCriticModel(e.target.value)} />
          <p className="text-low text-xs">
            The model the Critic runs on. Must support vision for image and Figma submissions.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            className="btn-sys"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                await saveSettings({ graceDays, criticName, criticModel, playerName });
                setSaved(true);
                setTimeout(() => setSaved(false), 2000);
              })
            }
          >
            Save
          </button>
          {saved && <span className="text-sys text-sm sys-label">Saved</span>}
        </div>
      </section>

      <section className="panel p-4">
        <h2 className="sys-label text-xs text-sys mb-3">[ API KEYS ]</h2>
        <div className="space-y-2 text-sm">
          <KeyRow label="ANTHROPIC_API_KEY" present={props.hasAnthropicKey} required />
          <KeyRow label="FIGMA_TOKEN" present={props.hasFigmaToken} />
        </div>
        <p className="text-low text-xs mt-3">
          Keys live in <code>.env.local</code> and are never sent anywhere except the Anthropic and
          Figma APIs. Restart the dev server after changing them.
        </p>
      </section>

      <section className="panel p-4">
        <h2 className="sys-label text-xs text-sys mb-3">[ DATABASE ]</h2>
        <p className="text-mid text-sm mb-3">
          Everything lives in <code>data/arise.db</code>. Back it up before anything risky.
        </p>
        <div className="flex gap-3 flex-wrap">
          <a href="/api/backup" className="btn-sys" download>
            Download DB backup
          </a>
          <a href="/api/export" className="btn-sys" download>
            Export JSON
          </a>
        </div>
      </section>
    </div>
  );
}

function KeyRow({ label, present, required }: { label: string; present: boolean; required?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-edge pb-2 last:border-0">
      <code className="text-mid">{label}</code>
      <span
        className="sys-label text-xs"
        style={{ color: present ? "var(--sys-blue)" : required ? "var(--reject)" : "var(--revise)" }}
      >
        {present ? "DETECTED" : required ? "MISSING — Critic disabled" : "not set — Figma intake disabled"}
      </span>
    </div>
  );
}
