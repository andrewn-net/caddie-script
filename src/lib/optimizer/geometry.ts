import { normalizeDeg, toRad } from "../physics";
import type { MetrePoint } from "../osm/types";

/** Geographic aim bearing from the tee to a local-metre target. */
export function aimBearingDeg(
  axisBearingDeg: number,
  target: MetrePoint,
): number {
  const relative = (Math.atan2(target.x, target.y) * 180) / Math.PI;
  return normalizeDeg(axisBearingDeg + relative);
}

export function aimRelativeDeg(target: MetrePoint): number {
  return (Math.atan2(target.x, target.y) * 180) / Math.PI;
}

/**
 * Convert an aim-frame sample into the hole frame.
 * `along` is metres down the aim line; `lateral` is metres to the golfer's
 * right of that aim line.
 */
export function aimFrameToHole(
  alongMetres: number,
  lateralMetres: number,
  target: MetrePoint,
): MetrePoint {
  const dist = Math.hypot(target.x, target.y) || 1;
  const ux = target.x / dist;
  const uy = target.y / dist;
  // Clockwise 90° from the aim direction is the golfer's right.
  const rx = uy;
  const ry = -ux;
  return {
    x: alongMetres * ux + lateralMetres * rx,
    y: alongMetres * uy + lateralMetres * ry,
  };
}

export function holeDistance(a: MetrePoint, b: MetrePoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function offsetTarget(
  base: MetrePoint,
  offsetMetres: number,
): MetrePoint {
  return { x: base.x + offsetMetres, y: base.y };
}

/** SVG rotation (Y-down) for an aim-aligned ellipse in the hole frame. */
export function ellipseRotationDeg(target: MetrePoint): number {
  return aimRelativeDeg(target);
}

export function bearingDeltaDeg(fromDeg: number, toDeg: number): number {
  const delta = normalizeDeg(toDeg - fromDeg);
  return delta > 180 ? delta - 360 : delta;
}

export function rad(deg: number): number {
  return toRad(deg);
}
