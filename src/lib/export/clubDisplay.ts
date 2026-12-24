import {
  carryIsEstimated,
  clubDistanceWarning,
  effectiveCarryM,
  effectiveTotalM,
  totalIsEstimated,
  type Club,
} from "../bag";
import { convertDistance, type DistanceUnit } from "../units";

export type ClubDistanceBadge = "total est." | "carry est." | "override";

export interface ClubDistanceDisplay {
  carryMetres: number;
  totalMetres: number;
  carryValue: number;
  totalValue: number;
  carryEstimated: boolean;
  totalEstimated: boolean;
  carryLabel: string;
  totalLabel: string;
  summary: string;
  badge: ClubDistanceBadge;
  warning: string | null;
  unitSuffix: "m" | "yd";
}

function rounded(metres: number, unit: DistanceUnit): number {
  return Math.round(convertDistance(metres, unit));
}

export function unitSuffix(unit: DistanceUnit): "m" | "yd" {
  return unit === "yards" ? "yd" : "m";
}

export function clubDistanceBadge(club: Club): ClubDistanceBadge {
  const carryEstimated = carryIsEstimated(club);
  const totalEstimated = totalIsEstimated(club);
  if (!carryEstimated && !totalEstimated) return "override";
  if (carryEstimated && !totalEstimated) return "carry est.";
  return "total est.";
}

/** Compact Carry/Total labels used by Bag rows and Card exports. */
export function clubDistanceDisplay(
  club: Club,
  unit: DistanceUnit,
): ClubDistanceDisplay {
  const carryMetres = effectiveCarryM(club);
  const totalMetres = effectiveTotalM(club);
  const carryEstimated = carryIsEstimated(club);
  const totalEstimated = totalIsEstimated(club);
  const suffix = unitSuffix(unit);
  const carryValue = rounded(carryMetres, unit);
  const totalValue = rounded(totalMetres, unit);
  const carryLabel = carryEstimated
    ? `${carryValue} carry est.`
    : `${carryValue} carry`;
  const totalLabel = totalEstimated
    ? `${totalValue} est.`
    : `${totalValue} total`;
  return {
    carryMetres,
    totalMetres,
    carryValue,
    totalValue,
    carryEstimated,
    totalEstimated,
    carryLabel,
    totalLabel,
    summary: `${carryLabel} · ${totalLabel}`,
    badge: clubDistanceBadge(club),
    warning: clubDistanceWarning(club),
    unitSuffix: suffix,
  };
}

export function formatClubDistanceLine(club: Club, unit: DistanceUnit): string {
  const display = clubDistanceDisplay(club, unit);
  return `${display.summary} ${display.unitSuffix}`;
}
