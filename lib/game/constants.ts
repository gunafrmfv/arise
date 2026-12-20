// Rank ladder and XP curve — see spec §4.1, §4.2. These values are law.

export const STATS = ["RES", "ARC", "INT", "VIS", "STG", "COM"] as const;
export type StatCode = (typeof STATS)[number];

export const STAT_NAMES: Record<StatCode, string> = {
  RES: "Research",
  ARC: "Architecture",
  INT: "Interaction",
  VIS: "Visual",
  STG: "Strategy",
  COM: "Communication",
};

export interface RankDef {
  code: string;
  label: string;
  title: string;
  /** Arc numbers whose boss battles must be cleared before the rank-up eval unlocks */
  requiredArcs: number[];
}

// Order matters: index = progression order.
export const RANKS: RankDef[] = [
  { code: "E", label: "E-Rank", title: "Novice", requiredArcs: [] },
  { code: "D", label: "D-Rank", title: "Explorer", requiredArcs: [0] },
  { code: "C", label: "C-Rank", title: "Practitioner", requiredArcs: [1, 2] },
  { code: "B", label: "B-Rank", title: "Product Designer", requiredArcs: [3, 4, 5] },
  { code: "A", label: "A-Rank", title: "Senior Product Designer", requiredArcs: [6, 7, 8] },
  { code: "S", label: "S-Rank", title: "Lead Designer", requiredArcs: [9, 10, 11] },
  { code: "NATIONAL", label: "National Level", title: "Design Architect", requiredArcs: [12, 13, 14] },
  { code: "MONARCH_CANDIDATE", label: "Monarch Candidate", title: "Product Strategist", requiredArcs: [15, 16] },
  { code: "SHADOW_MONARCH", label: "Shadow Monarch", title: "Master Builder / Legend", requiredArcs: [17] },
];

export function rankIndex(code: string): number {
  return RANKS.findIndex((r) => r.code === code);
}

export function nextRank(code: string): RankDef | null {
  const i = rankIndex(code);
  return i >= 0 && i < RANKS.length - 1 ? RANKS[i + 1] : null;
}

/**
 * XP required to advance from `level` to `level + 1`.
 *
 * Vol 1 specified `100 * level^1.35`, but the Vol 2 fixed XP economy totals
 * ~45k XP for the full campaign — that curve would land the Player at ~L19.
 * Appendix A requires the ledger simulation to land at L85–95, so the curve
 * keeps its 1.35 shape with the constant rescaled to 2.7 (validated by
 * scripts/simulate-ledger.ts → lands at ~L90). Changing this constant
 * requires re-running the simulation.
 */
export function xpToNext(level: number): number {
  return Math.max(10, Math.round((2.7 * Math.pow(level, 1.35)) / 5) * 5);
}

export const MAX_LEVEL = 100;

// Quality multipliers by Critic-approved attempt number (§4.1)
export function qualityMultiplier(attempt: number): number {
  if (attempt <= 1) return 1.5;
  if (attempt === 2) return 1.0;
  return 0.75;
}

// Gate XP payouts by rank (§4.1)
export const GATE_CLEAR_XP: Record<string, number> = {
  E: 300,
  D: 500,
  C: 800,
  B: 1200,
  A: 1500,
};

export const GATE_OBJECTIVE_XP: Record<string, number> = {
  E: 50,
  D: 80,
  C: 110,
  B: 150,
  A: 200,
};

export const ARTIFACT_XP = 40;
export const KNOWLEDGE_CHECK_XP = 25;
export const RANKUP_XP = 1000;

export const DEFAULT_GRACE_DAYS = 10;
