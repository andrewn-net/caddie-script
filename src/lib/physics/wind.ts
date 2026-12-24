import { kmhToMs, normalizeDeg, toRad } from "./angles";

/**
 * Meteorological wind is reported as the direction it comes FROM.
 * 0° = from North, 90° = from East, 180° = from South, 270° = from West.
 *
 * A shot bearing is the direction the ball travels TOWARD, using the same
 * 0° = North clockwise convention as `hole.local.axisBearingDeg`.
 *
 * Relative angle `windFrom - shotBearing`:
 *   0°   wind from ahead          → headwind
 *   90°  wind from the right      → R→L crosswind (pushes the ball left)
 *   180° wind from behind         → tailwind
 *   270° wind from the left       → L→R crosswind (pushes the ball right)
 */
export interface WindVector {
  speedKmh: number;
  /** Meteorological FROM direction, degrees clockwise from north. */
  directionFromDeg: number;
  gustsKmh?: number;
}

export interface ShotWindComponents {
  relativeFromDeg: number;
  /** Positive = headwind, negative = tailwind. m/s. */
  headwindMs: number;
  /**
   * Positive = wind from the golfer's right (R→L).
   * Negative = wind from the golfer's left (L→R).
   * m/s.
   */
  crosswindFromRightMs: number;
}

export interface WindShotAdjustment {
  components: ShotWindComponents;
  /** Change in carry. Negative = shorter, positive = longer. Metres. */
  carryDeltaMetres: number;
  /**
   * Lateral drift in the hole frame. Negative = left, positive = right.
   * Metres.
   */
  driftMetres: number;
  /** Carry after wind. Metres. */
  adjustedCarryMetres: number;
}

/**
 * Carry-effect coefficients as a fraction of still-air carry per m/s of
 * along-track wind. Headwind costs more distance than the same tailwind
 * returns, matching the usual "into the wind hurts more" rule of thumb.
 *
 * 1 m/s ≈ 3.6 km/h ≈ 2.2 mph. At driver-length carries these work out to
 * roughly 1% of carry per mph of headwind and 0.5% per mph of tailwind.
 */
export const HEADWIND_CARRY_FRACTION_PER_MS = 0.022;
export const TAILWIND_CARRY_FRACTION_PER_MS = 0.011;

/**
 * Lateral drift (metres) ≈ crosswind (m/s) × carry (m) × this factor.
 * The carry term stands in for time of flight on a flat 2D hole: longer
 * shots hang longer and drift farther. 5 m/s across a 200 m shot drifts
 * about 12 m.
 */
export const CROSSWIND_DRIFT_PER_MS_PER_METRE = 0.012;

export function decomposeWind(
  wind: WindVector,
  shotBearingDeg: number,
): ShotWindComponents {
  const relativeFromDeg = normalizeDeg(wind.directionFromDeg - shotBearingDeg);
  const speedMs = kmhToMs(Math.max(0, wind.speedKmh));
  const relativeRad = toRad(relativeFromDeg);
  return {
    relativeFromDeg,
    headwindMs: speedMs * Math.cos(relativeRad),
    crosswindFromRightMs: speedMs * Math.sin(relativeRad),
  };
}

export function carryDeltaMetres(
  carryMetres: number,
  headwindMs: number,
): number {
  if (carryMetres <= 0 || headwindMs === 0) return 0;
  if (headwindMs > 0) {
    return -HEADWIND_CARRY_FRACTION_PER_MS * headwindMs * carryMetres;
  }
  return -TAILWIND_CARRY_FRACTION_PER_MS * headwindMs * carryMetres;
}

export function crosswindDriftMetres(
  carryMetres: number,
  crosswindFromRightMs: number,
): number {
  if (carryMetres <= 0 || crosswindFromRightMs === 0) return 0;
  // Wind from the right pushes the ball left (negative X in the hole frame).
  return -crosswindFromRightMs * carryMetres * CROSSWIND_DRIFT_PER_MS_PER_METRE;
}

export function adjustCarryForWind(
  carryMetres: number,
  wind: WindVector,
  shotBearingDeg: number,
): WindShotAdjustment {
  const components = decomposeWind(wind, shotBearingDeg);
  const delta = carryDeltaMetres(carryMetres, components.headwindMs);
  const drift = crosswindDriftMetres(carryMetres, components.crosswindFromRightMs);
  return {
    components,
    carryDeltaMetres: delta,
    driftMetres: drift,
    adjustedCarryMetres: Math.max(0, carryMetres + delta),
  };
}

/**
 * "Plays like" distance: into the wind the hole (or shot) plays longer,
 * downwind it plays shorter. Calm air returns the geometric length.
 */
export function playsLikeMetres(
  geometricMetres: number,
  wind: WindVector,
  shotBearingDeg: number,
): number {
  const { carryDeltaMetres: delta } = adjustCarryForWind(
    geometricMetres,
    wind,
    shotBearingDeg,
  );
  return Math.max(0, geometricMetres - delta);
}

/** Unit vector in the hole frame (+X right, +Y toward the green) for a geographic bearing. */
export function bearingToHoleFrame(
  bearingDeg: number,
  axisBearingDeg: number,
): { x: number; y: number } {
  const relative = toRad(normalizeDeg(bearingDeg - axisBearingDeg));
  return { x: Math.sin(relative), y: Math.cos(relative) };
}

/** Direction the wind is blowing TOWARD, still geographic, 0° = north. */
export function windTowardDeg(directionFromDeg: number): number {
  return normalizeDeg(directionFromDeg + 180);
}
