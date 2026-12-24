import { decomposeWind, type WindVector } from "../physics";
import { formatDistance, type DistanceUnit } from "../units";
import type {
  CandidateResult,
  OptimizeHoleInput,
  Strategy,
  SurfaceBreakdown,
} from "./types";

export function formatSurfaceBreakdown(
  surfaces: SurfaceBreakdown,
  digits = 0,
): string {
  const parts: string[] = [];
  const order: Array<keyof SurfaceBreakdown> = [
    "fairway",
    "green",
    "rough",
    "bunker",
    "wood",
    "water",
  ];
  for (const key of order) {
    const pct = surfaces[key] * 100;
    if (pct < 0.5) continue;
    parts.push(`${key} ${pct.toFixed(digits)}%`);
  }
  return parts.join(" · ");
}

export function windCue(
  wind: WindVector | null,
  shotBearingDeg: number,
): string {
  if (!wind || wind.speedKmh < 1) return "calm";
  const components = decomposeWind(wind, shotBearingDeg);
  const speed = Math.round(wind.speedKmh);
  if (Math.abs(components.headwindMs) >= Math.abs(components.crosswindFromRightMs)) {
    return components.headwindMs >= 0 ? `into ${speed}` : `down ${speed}`;
  }
  return components.crosswindFromRightMs >= 0
    ? `cross R ${speed}`
    : `cross L ${speed}`;
}

export function hazardCue(input: OptimizeHoleInput, landing: { x: number; y: number }): string | null {
  let waterLeft = 0;
  let waterRight = 0;
  for (const ring of input.water) {
    for (const point of ring) {
      if (point.y < landing.y - 50 || point.y > landing.y + 80) continue;
      if (point.x < 0) waterLeft += 1;
      if (point.x > 0) waterRight += 1;
    }
  }
  if (waterRight > 6 && waterRight >= waterLeft) return "river R";
  if (waterLeft > 6) return "water L";

  let woodLeft = 0;
  let woodRight = 0;
  for (const ring of input.woods) {
    for (const point of ring) {
      if (Math.abs(point.y - landing.y) > 40) continue;
      if (point.x < -10) woodLeft += 1;
      if (point.x > 10) woodRight += 1;
    }
  }
  if (woodLeft > 8 && woodLeft > woodRight) return "woods L";
  if (woodRight > 8 && woodRight > woodLeft) return "woods R";

  for (const ring of input.bunkers) {
    const near = ring.some((point) => Math.hypot(point.x - landing.x, point.y - landing.y) < 22);
    if (!near) continue;
    const meanX = ring.reduce((sum, point) => sum + point.x, 0) / ring.length;
    return meanX >= 0 ? "bunker R" : "bunker L";
  }
  return null;
}

export function buildRationale(
  result: CandidateResult,
  strategy: Strategy,
  unit: DistanceUnit = "metres",
): string {
  const club = result.candidate.club.shortLabel;
  const aim = result.candidate.aim.label;
  const fw = Math.round((result.surfaces.fairway + result.surfaces.green) * 100);
  const blow = Math.round(result.blowupRate * 100);
  const bits = [
    `${club} to ${aim} finds short grass ${fw}% of the time`,
    `blowup ${blow}%`,
  ];
  if (result.surfaces.water >= 0.04) {
    bits.push(`water ${Math.round(result.surfaces.water * 100)}%`);
  }
  if (result.surfaces.wood >= 0.08) {
    bits.push(`woods ${Math.round(result.surfaces.wood * 100)}%`);
  }
  if (strategy === "safe") bits.push("safe dial prefers the lower blowup line");
  if (strategy === "aggressive") {
    bits.push("aggressive dial chases expected strokes");
  }
  bits.push(
    `mean landing ${formatDistance(result.meanLanding.y, unit)} from the tee`,
  );
  return `${bits.join(" · ")}.`;
}

export function buildCue(
  holeRef: number,
  result: CandidateResult,
  input: OptimizeHoleInput,
): string {
  const wind = windCue(input.wind, result.candidate.aim.bearingDeg);
  const hazard = hazardCue(input, result.meanLanding);
  const parts = [
    `H${holeRef}: ${result.candidate.club.shortLabel} ${result.candidate.aim.label}`,
    wind,
  ];
  if (hazard) parts.push(hazard);
  return parts.join(" · ");
}

