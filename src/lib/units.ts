/** International yard, exact. */
export const METRES_PER_YARD = 0.9144;

export type DistanceUnit = "metres" | "yards";

export function metresToYards(metres: number): number {
  return metres / METRES_PER_YARD;
}

export function yardsToMetres(yards: number): number {
  return yards * METRES_PER_YARD;
}

export function convertDistance(metres: number, unit: DistanceUnit): number {
  return unit === "yards" ? metresToYards(metres) : metres;
}

export function formatDistance(metres: number, unit: DistanceUnit, digits = 0): string {
  const value = convertDistance(metres, unit);
  const rounded = value.toFixed(digits);
  return unit === "yards" ? `${rounded} yd` : `${rounded} m`;
}

export function unitLabel(unit: DistanceUnit): string {
  return unit === "yards" ? "yards" : "metres";
}
