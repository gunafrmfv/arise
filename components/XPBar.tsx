"use client";

export function XPBar({ current, needed }: { current: number; needed: number }) {
  const pct = Math.min(100, (current / needed) * 100);
  return (
    <div>
      <div className="xp-bar">
        <div className="xp-bar-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex justify-between mt-1 text-xs text-low font-body tabular-nums">
        <span>
          {current.toLocaleString()} / {needed.toLocaleString()} XP
        </span>
        <span>{pct.toFixed(1)}%</span>
      </div>
    </div>
  );
}
