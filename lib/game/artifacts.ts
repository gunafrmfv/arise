export const ARTIFACT_TYPES = [
  { code: "DESIGN_SYSTEM", label: "Design system" },
  { code: "COMPONENT_LIB", label: "Component library" },
  { code: "IA_PATTERN", label: "IA pattern" },
  { code: "FLOW_TEMPLATE", label: "Flow template" },
  { code: "PROPOSAL", label: "Proposal template" },
  { code: "CHECKLIST", label: "Checklist" },
  { code: "FRAMEWORK", label: "Framework / doc" },
  { code: "OTHER", label: "Other" },
] as const;

export const ARTIFACT_TYPE_LABEL: Record<string, string> = Object.fromEntries(
  ARTIFACT_TYPES.map((t) => [t.code, t.label])
);
