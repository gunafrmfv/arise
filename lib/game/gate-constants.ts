// Client-safe Gate constants. Kept separate from lib/game/gates.ts so client
// components never pull the Anthropic SDK (and its node: imports) into the bundle.

export const GATE_RANKS = ["E", "D", "C", "B", "A"] as const;

export const GATE_RANK_HINTS: Record<string, string> = {
  E: "Simple landing page or single-screen job",
  D: "Small multi-screen project",
  C: "Full product feature or small app",
  B: "Substantial product engagement",
  A: "Full multi-month SaaS engagement",
};
