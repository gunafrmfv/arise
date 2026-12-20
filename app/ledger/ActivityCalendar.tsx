"use client";

interface Log {
  date: string;
  active: boolean;
  graceConsumed: boolean;
  penaltyXp: number;
}

/** Monthly activity calendar: active / grace / penalty days (§8.10). */
export function ActivityCalendar({ logs }: { logs: Log[] }) {
  const byDate = new Map(logs.map((l) => [l.date, l]));

  // Last 6 months, oldest first
  const months: { label: string; days: (Log | { date: string } | null)[] }[] = [];
  const cursor = new Date();
  cursor.setDate(1);
  cursor.setMonth(cursor.getMonth() - 5);

  for (let m = 0; m < 6; m++) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay();
    const days: (Log | { date: string } | null)[] = Array(firstWeekday).fill(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      days.push(byDate.get(date) ?? { date });
    }
    months.push({
      label: cursor.toLocaleString(undefined, { month: "short", year: "2-digit" }),
      days,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  function colorFor(day: Log | { date: string } | null): string {
    if (!day) return "transparent";
    if (!("active" in day)) return "var(--abyss)";
    if (day.penaltyXp > 0) return "var(--penalty)";
    if (day.active) return "var(--sys-blue)";
    if (day.graceConsumed) return "var(--revise)";
    return "var(--abyss)";
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <div className="flex gap-4 overflow-x-auto pb-2">
        {months.map((m) => (
          <div key={m.label} className="shrink-0">
            <div className="sys-label text-[10px] text-low mb-1">{m.label}</div>
            <div className="grid grid-cols-7 gap-[3px]">
              {m.days.map((day, i) => (
                <div
                  key={i}
                  title={day ? `${day.date}${"active" in day ? (day.penaltyXp > 0 ? " — penalty" : day.active ? " — active" : day.graceConsumed ? " — grace" : "") : ""}` : ""}
                  className="w-[11px] h-[11px] border"
                  style={{
                    background: colorFor(day),
                    borderColor:
                      day && day.date === today ? "var(--sys-bright)" : "var(--panel-edge)",
                    opacity: day ? 1 : 0,
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-4 mt-3 text-xs text-low">
        <Legend color="var(--sys-blue)" label="Active" />
        <Legend color="var(--revise)" label="Grace consumed" />
        <Legend color="var(--penalty)" label="Penalty" />
        <Legend color="var(--abyss)" label="Untracked" />
      </div>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="w-[10px] h-[10px] border inline-block"
        style={{ background: color, borderColor: "var(--panel-edge)" }}
      />
      {label}
    </span>
  );
}
