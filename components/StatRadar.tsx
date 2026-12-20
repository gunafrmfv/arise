"use client";

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
} from "recharts";

export function StatRadar({ stats }: { stats: Record<string, number> }) {
  const data = Object.entries(stats).map(([stat, value]) => ({ stat, value }));
  return (
    <div className="w-full h-64">
      <ResponsiveContainer>
        <RadarChart data={data} outerRadius="75%">
          <PolarGrid stroke="var(--panel-edge)" />
          <PolarAngleAxis
            dataKey="stat"
            tick={{ fill: "var(--text-mid)", fontSize: 12, fontFamily: "Rajdhani" }}
          />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
          <Radar
            dataKey="value"
            stroke="var(--sys-blue)"
            fill="var(--sys-blue)"
            fillOpacity={0.15}
            strokeWidth={1.5}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
