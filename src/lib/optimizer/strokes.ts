import type { MetrePoint } from "../osm/types";
import type { SurfaceLie } from "./types";

/**
 * Broadie-inspired expected strokes to hole out.
 *
 * Mark Broadie's PGA Tour tables are the shape of this proxy: strokes fall
 * quickly inside 40 m, sit near 3 from 100–180 m on the fairway, and rise
 * faster from rough, sand, and recovery lies. The numbers below are lifted
 * toward a mid-handicap amateur (about +0.45 vs Tour on full shots, milder
 * on the green) so Queens Park recommendations stay honest for a public
 * course. Distances are metres to the pin; values are interpolated linearly.
 *
 * This is a planning proxy, not a strokes-gained engine. It exists so every
 * simulated landing can be scored the same way.
 */

interface Knot {
  d: number;
  s: number;
}

const PUTTING: Knot[] = [
  { d: 0, s: 1.0 },
  { d: 0.4, s: 1.04 },
  { d: 1, s: 1.18 },
  { d: 2, s: 1.5 },
  { d: 4, s: 1.78 },
  { d: 8, s: 2.02 },
  { d: 12, s: 2.16 },
  { d: 18, s: 2.3 },
  { d: 25, s: 2.42 },
  { d: 35, s: 2.55 },
];

const FAIRWAY: Knot[] = [
  { d: 8, s: 2.28 },
  { d: 20, s: 2.52 },
  { d: 40, s: 2.78 },
  { d: 60, s: 2.92 },
  { d: 80, s: 3.05 },
  { d: 100, s: 3.18 },
  { d: 120, s: 3.28 },
  { d: 140, s: 3.38 },
  { d: 160, s: 3.5 },
  { d: 180, s: 3.62 },
  { d: 200, s: 3.76 },
  { d: 230, s: 3.96 },
  { d: 260, s: 4.16 },
  { d: 300, s: 4.42 },
  { d: 360, s: 4.78 },
];

const ROUGH_DELTA: Knot[] = [
  { d: 10, s: 0.18 },
  { d: 40, s: 0.28 },
  { d: 80, s: 0.34 },
  { d: 140, s: 0.38 },
  { d: 220, s: 0.42 },
  { d: 320, s: 0.48 },
];

const BUNKER_DELTA: Knot[] = [
  { d: 10, s: 0.42 },
  { d: 30, s: 0.5 },
  { d: 80, s: 0.58 },
  { d: 140, s: 0.62 },
  { d: 220, s: 0.7 },
];

/** Extra metres added to remaining distance after a wood / tree lie. */
export const WOOD_RECOVERY_METRES = 48;
/** Extra strokes on top of the recovered fairway value. */
export const WOOD_STROKE_PENALTY = 0.62;
/** Drop distance after a penalty-area landing. */
export const WATER_RECOVERY_METRES = 40;
/** Penalty stroke for water. */
export const WATER_PENALTY_STROKES = 1;
/** Mid-handicap bump applied to every non-green remaining-strokes value. */
export const AMATEUR_FULL_SHOT_BUMP = 0.38;

function interpolate(knots: Knot[], distance: number): number {
  const d = Math.max(0, distance);
  if (d <= knots[0].d) return knots[0].s;
  const last = knots[knots.length - 1];
  if (d >= last.d) {
    const prev = knots[knots.length - 2];
    const slope = (last.s - prev.s) / (last.d - prev.d);
    return last.s + slope * (d - last.d);
  }
  for (let i = 1; i < knots.length; i += 1) {
    const right = knots[i];
    if (d <= right.d) {
      const left = knots[i - 1];
      const t = (d - left.d) / (right.d - left.d);
      return left.s + t * (right.s - left.s);
    }
  }
  return last.s;
}

export function remainingDistanceMetres(
  landing: MetrePoint,
  pin: MetrePoint,
): number {
  return Math.hypot(landing.x - pin.x, landing.y - pin.y);
}

export function puttingStrokes(distanceMetres: number): number {
  return interpolate(PUTTING, distanceMetres);
}

export function fairwayStrokes(distanceMetres: number): number {
  if (distanceMetres <= 6) return puttingStrokes(distanceMetres) + 0.12;
  return interpolate(FAIRWAY, distanceMetres);
}

/**
 * Expected strokes to hole out from a classified lie.
 * Water is handled by `scoreLanding` because it also adds a penalty stroke.
 */
export function expectedStrokesToHoleOut(
  surface: SurfaceLie,
  distanceMetres: number,
): number {
  const d = Math.max(0, distanceMetres);
  switch (surface) {
    case "green":
      return puttingStrokes(d);
    case "fairway":
      return fairwayStrokes(d) + AMATEUR_FULL_SHOT_BUMP;
    case "rough":
      return fairwayStrokes(d) + interpolate(ROUGH_DELTA, d) + AMATEUR_FULL_SHOT_BUMP;
    case "bunker":
      return fairwayStrokes(d) + interpolate(BUNKER_DELTA, d) + AMATEUR_FULL_SHOT_BUMP;
    case "wood":
      return (
        fairwayStrokes(d + WOOD_RECOVERY_METRES) +
        WOOD_STROKE_PENALTY +
        AMATEUR_FULL_SHOT_BUMP
      );
    case "water":
      return (
        WATER_PENALTY_STROKES +
        fairwayStrokes(d + WATER_RECOVERY_METRES) +
        interpolate(ROUGH_DELTA, d + WATER_RECOVERY_METRES) +
        AMATEUR_FULL_SHOT_BUMP
      );
  }
}

export interface LandingScore {
  remainingMetres: number;
  expectedRemaining: number;
  /** Tee shot (1) + penalty if any + expected remaining. */
  holeScore: number;
  penaltyStrokes: number;
  blowup: boolean;
}

/**
 * Score one simulated tee-shot landing.
 * Blowup = double bogey or worse against the resolved hole par.
 */
export function scoreLanding(
  surface: SurfaceLie,
  landing: MetrePoint,
  pin: MetrePoint,
  par: number,
): LandingScore {
  const remainingMetres = remainingDistanceMetres(landing, pin);
  const expectedRemaining = expectedStrokesToHoleOut(surface, remainingMetres);
  const penaltyStrokes = surface === "water" ? WATER_PENALTY_STROKES : 0;
  const holeScore = 1 + expectedRemaining;
  const blowup =
    holeScore >= par + 2 ||
    surface === "water" ||
    (surface === "wood" && remainingMetres > 70);
  return {
    remainingMetres,
    expectedRemaining,
    holeScore,
    penaltyStrokes,
    blowup,
  };
}
