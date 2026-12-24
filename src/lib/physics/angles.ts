/** Wrap any degree value into [0, 360). */
export function normalizeDeg(deg: number): number {
  const wrapped = deg % 360;
  return wrapped < 0 ? wrapped + 360 : wrapped;
}

/** Smallest signed difference `to - from` in (-180, 180]. */
export function signedDeltaDeg(fromDeg: number, toDeg: number): number {
  const delta = normalizeDeg(toDeg - fromDeg);
  return delta > 180 ? delta - 360 : delta;
}

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function kmhToMs(kmh: number): number {
  return kmh / 3.6;
}

export function msToKmh(ms: number): number {
  return ms * 3.6;
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

export function compassLabel(deg: number): string {
  const index = Math.round(normalizeDeg(deg) / 45) % 8;
  return COMPASS[index];
}
