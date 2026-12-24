import { effectiveCarryM, type Club } from "../bag";
import type { MetrePoint } from "../osm/types";
import { aimBearingDeg, offsetTarget } from "./geometry";
import type { AimKind, AimLine, OptimizeHoleInput, ShotCandidate } from "./types";

/** Skip clubs whose still-air carry flies this far past the green. */
export const PAST_GREEN_SKIP_METRES = 25;
/** Short wedges are skipped on tee shots unless the hole is reachable. */
export const SHORT_WEDGE_CARRY_METRES = 95;

const TEE_OFFSETS: Array<{ kind: AimKind; metres: number; label: string }> = [
  { kind: "left-edge", metres: -16, label: "L-edge" },
  { kind: "left-centre", metres: -8, label: "L-ctr" },
  { kind: "centre", metres: 0, label: "ctr" },
  { kind: "right-centre", metres: 8, label: "R-ctr" },
  { kind: "right-edge", metres: 16, label: "R-edge" },
];

const GREEN_OFFSETS: Array<{ kind: AimKind; metres: number; label: string }> = [
  { kind: "pin-left", metres: -7, label: "pin L" },
  { kind: "pin", metres: 0, label: "pin" },
  { kind: "pin-right", metres: 7, label: "pin R" },
];

function clubsByCarry(clubs: Club[]): Club[] {
  return [...clubs].sort((a, b) => effectiveCarryM(b) - effectiveCarryM(a));
}

function isReachable(lengthMetres: number, clubs: Club[]): boolean {
  const longestClub = clubsByCarry(clubs)[0];
  const longest = longestClub ? effectiveCarryM(longestClub) : 0;
  return lengthMetres <= longest + 18;
}

function hazardAvoidOffsets(
  input: OptimizeHoleInput,
  landingY: number,
): Array<{ kind: AimKind; metres: number; label: string }> {
  const extras: Array<{ kind: AimKind; metres: number; label: string }> = [];
  const window = 28;
  let waterLeft = 0;
  let waterRight = 0;
  for (const ring of input.water) {
    for (const point of ring) {
      if (Math.abs(point.y - landingY) > window + 40) continue;
      if (point.x < -6) waterLeft += 1;
      if (point.x > 6) waterRight += 1;
    }
  }
  if (waterRight > waterLeft + 4) {
    extras.push({ kind: "hazard-avoid", metres: -12, label: "away L" });
  } else if (waterLeft > waterRight + 4) {
    extras.push({ kind: "hazard-avoid", metres: 12, label: "away R" });
  }

  let bunkerLeft = false;
  let bunkerRight = false;
  for (const ring of input.bunkers) {
    const nearGreen = ring.some(
      (point) => Math.abs(point.y - input.pin.y) < 28,
    );
    if (!nearGreen) continue;
    const meanX =
      ring.reduce((sum, point) => sum + point.x, 0) / Math.max(1, ring.length);
    if (meanX < -2) bunkerLeft = true;
    if (meanX > 2) bunkerRight = true;
  }
  if (bunkerLeft && !bunkerRight) {
    extras.push({ kind: "hazard-avoid", metres: 6, label: "clear R" });
  } else if (bunkerRight && !bunkerLeft) {
    extras.push({ kind: "hazard-avoid", metres: -6, label: "clear L" });
  }
  return extras;
}

function makeAim(
  axisBearingDeg: number,
  kind: AimKind,
  offsetMetres: number,
  target: MetrePoint,
  label: string,
): AimLine {
  return {
    id: `${kind}:${offsetMetres.toFixed(1)}`,
    kind,
    offsetMetres,
    target,
    bearingDeg: aimBearingDeg(axisBearingDeg, target),
    label,
  };
}

function reachableClubs(clubs: Club[], lengthMetres: number): Club[] {
  const usable = clubs.filter((club) => {
    const carry = effectiveCarryM(club);
    const delta = carry - lengthMetres;
    return delta <= 14 && carry >= lengthMetres - 28;
  });
  if (usable.length > 0) return usable;
  return clubsByCarry(clubs).slice(0, 3);
}

function teeClubs(clubs: Club[], lengthMetres: number): Club[] {
  const longest = clubsByCarry(clubs)[0];
  const selected = clubs.filter((club) => {
    const carry = effectiveCarryM(club);
    if (carry > lengthMetres + PAST_GREEN_SKIP_METRES) return false;
    if (carry < SHORT_WEDGE_CARRY_METRES && lengthMetres > carry + 40) {
      return false;
    }
    return true;
  });
  if (selected.length > 0) return selected;
  return longest ? [longest] : clubs.slice(0, 1);
}

function uniqueAims(aims: AimLine[]): AimLine[] {
  const seen = new Set<string>();
  const unique: AimLine[] = [];
  for (const aim of aims) {
    const key = `${aim.label}:${aim.offsetMetres.toFixed(1)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(aim);
  }
  return unique;
}

/**
 * Build club + aim-line candidates for one hole.
 *
 * Par 3s and other reachable holes aim at the pin with slight L/R offsets,
 * plus a clear-side line when a greenside bunker or water sits on one flank.
 * Par 4s and 5s keep sensible tee clubs and sweep left edge → right edge.
 */
export function generateCandidates(input: OptimizeHoleInput): ShotCandidate[] {
  const clubs = input.clubs.filter((club) => effectiveCarryM(club) > 0);
  if (clubs.length === 0) return [];

  const reachable = isReachable(input.lengthMetres, clubs);
  const candidates: ShotCandidate[] = [];

  if (reachable) {
    const pinBase: MetrePoint = { x: input.pin.x, y: input.pin.y };
    const aims = uniqueAims(
      [...GREEN_OFFSETS, ...hazardAvoidOffsets(input, input.pin.y)].map((item) =>
        makeAim(
          input.axisBearingDeg,
          item.kind,
          item.metres,
          offsetTarget(pinBase, item.metres),
          item.label,
        ),
      ),
    );
    for (const club of reachableClubs(clubs, input.lengthMetres)) {
      for (const aim of aims) {
        candidates.push({
          id: `${club.id}|${aim.id}`,
          club,
          aim,
        });
      }
    }
    return candidates;
  }

  for (const club of teeClubs(clubs, input.lengthMetres)) {
    const landingY = Math.min(effectiveCarryM(club), input.lengthMetres - 8);
    const aims = uniqueAims(
      [...TEE_OFFSETS, ...hazardAvoidOffsets(input, landingY)].map((item) => {
        const target = { x: item.metres, y: Math.max(40, landingY) };
        return makeAim(
          input.axisBearingDeg,
          item.kind,
          item.metres,
          target,
          item.label,
        );
      }),
    );
    for (const aim of aims) {
      candidates.push({
        id: `${club.id}|${aim.id}`,
        club,
        aim,
      });
    }
  }
  return candidates;
}

export function isReachableHole(lengthMetres: number, clubs: Club[]): boolean {
  return isReachable(lengthMetres, clubs);
}
