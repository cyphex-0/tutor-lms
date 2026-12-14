export interface SubjectColorSwatch {
  hex: string;
  label: string;
}

export const SUBJECT_COLOR_SWATCHES: readonly SubjectColorSwatch[] = [
  { hex: "#0369A1", label: "Academic Blue" },
  { hex: "#15803D", label: "Forest Green" },
  { hex: "#B45309", label: "Amber Ochre" },
  { hex: "#B91C1C", label: "Crimson Red" },
  { hex: "#0F766E", label: "Deep Teal" },
  { hex: "#1D4ED8", label: "Cobalt Blue" },
  { hex: "#C2410C", label: "Terracotta" },
  { hex: "#334155", label: "Slate Ink" },
] as const;

export const DEFAULT_SUBJECT_COLOR = "#0369A1";

export function getSubjectColorLabel(hex: string): string {
  const match = SUBJECT_COLOR_SWATCHES.find(
    (swatch) => swatch.hex.toUpperCase() === hex.toUpperCase(),
  );
  return match ? match.label : hex.toUpperCase();
}
