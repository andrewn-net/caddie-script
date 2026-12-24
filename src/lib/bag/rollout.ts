import type { Club } from "./types";

/**
 * Club-category rollout as a fraction of carry.
 *
 * `total = carry * (1 + rollout)` and `carry = total / (1 + rollout)`.
 * Ratios are dimensionless, so they scale across swing speeds and m/yd.
 *
 *   Driver                 10%
 *   Fairway woods          7%
 *   Hybrids                5.5%
 *   Long irons (3–5)       5%
 *   Mid irons (6–8)        3.5%
 *   Short irons (9 / PW)   2%
 *   Wedges (GW/AW/SW/LW)   1%
 *   Fallback / custom      4%
 */
export type ClubCategory =
  | "driver"
  | "fairway"
  | "hybrid"
  | "long-iron"
  | "mid-iron"
  | "short-iron"
  | "wedge"
  | "custom";

export const ROLLOUT_RATIO: Record<ClubCategory, number> = {
  driver: 0.1,
  fairway: 0.07,
  hybrid: 0.055,
  "long-iron": 0.05,
  "mid-iron": 0.035,
  "short-iron": 0.02,
  wedge: 0.01,
  custom: 0.04,
};

const FALLBACK_CARRY_METRES = 140;

function token(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function inferClubCategory(
  name: string,
  shortLabel: string,
): ClubCategory {
  const label = token(shortLabel);
  const title = token(name);
  const haystack = `${label} ${title}`;

  if (
    label === "dr" ||
    label === "1w" ||
    label === "d" ||
    title.includes("driver") ||
    haystack.includes("1w")
  ) {
    return "driver";
  }
  if (
    /^(3w|5w|7w|2w|4w)$/.test(label) ||
    title.includes("fairway") ||
    /[357]wood/.test(title)
  ) {
    return "fairway";
  }
  if (
    /h$/.test(label) ||
    title.includes("hybrid") ||
    /^(2h|3h|4h|5h|6h)$/.test(label)
  ) {
    return "hybrid";
  }
  if (/^(3i|4i|5i|2i)$/.test(label) || /[2-5]iron/.test(title)) {
    return "long-iron";
  }
  if (/^(6i|7i|8i)$/.test(label) || /[6-8]iron/.test(title)) {
    return "mid-iron";
  }
  if (
    /^(9i|pw)$/.test(label) ||
    title.includes("pitching") ||
    title.includes("9iron")
  ) {
    return "short-iron";
  }
  if (
    /^(gw|aw|sw|lw)$/.test(label) ||
    title.includes("gap") ||
    title.includes("approach") ||
    title.includes("sand") ||
    title.includes("lob") ||
    title.includes("wedge")
  ) {
    return "wedge";
  }
  return "custom";
}

export function rolloutRatioFor(club: Pick<Club, "name" | "shortLabel">): number {
  return ROLLOUT_RATIO[inferClubCategory(club.name, club.shortLabel)];
}

export function rolloutFactorFor(club: Pick<Club, "name" | "shortLabel">): number {
  return 1 + rolloutRatioFor(club);
}

function positive(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : null;
}

/** Carry used by wind physics and Monte Carlo, entered or estimated. */
export function effectiveCarryM(club: Club): number {
  const enteredCarry = positive(club.carryM);
  if (enteredCarry != null) return enteredCarry;
  const enteredTotal = positive(club.totalM);
  if (enteredTotal != null) return enteredTotal / rolloutFactorFor(club);
  return FALLBACK_CARRY_METRES;
}

/** Total distance, entered or estimated from effective carry. */
export function effectiveTotalM(club: Club): number {
  const enteredTotal = positive(club.totalM);
  if (enteredTotal != null) return enteredTotal;
  return effectiveCarryM(club) * rolloutFactorFor(club);
}

export function carryIsEstimated(club: Club): boolean {
  return positive(club.carryM) == null;
}

export function totalIsEstimated(club: Club): boolean {
  return positive(club.totalM) == null;
}

export function clubDistanceWarning(club: Club): string | null {
  const carry = positive(club.carryM);
  const total = positive(club.totalM);
  if (carry != null && total != null && total < carry) {
    return "Total is shorter than carry. Values are kept as entered.";
  }
  if (carry == null && total == null) {
    return "Enter a carry or a total so this club stays usable.";
  }
  return null;
}

export function estimateTotalFromCarry(
  carryMetres: number,
  club: Pick<Club, "name" | "shortLabel">,
): number {
  return carryMetres * rolloutFactorFor(club);
}

export function estimateCarryFromTotal(
  totalMetres: number,
  club: Pick<Club, "name" | "shortLabel">,
): number {
  return totalMetres / rolloutFactorFor(club);
}

/**
 * Apply a carry edit. Clearing carry reverts it to an estimate from total
 * when total is user-entered; otherwise the previous carry is kept so the
 * club never ends up with both fields empty.
 */
export function setClubCarry(club: Club, carryM: number | null): Club {
  if (carryM == null || !Number.isFinite(carryM) || carryM <= 0) {
    if (positive(club.totalM) != null) return { ...club, carryM: null };
    return { ...club, carryM: effectiveCarryM(club), totalM: club.totalM };
  }
  return { ...club, carryM };
}

export function setClubTotal(club: Club, totalM: number | null): Club {
  if (totalM == null || !Number.isFinite(totalM) || totalM <= 0) {
    if (positive(club.carryM) != null) return { ...club, totalM: null };
    return { ...club, totalM: effectiveTotalM(club), carryM: club.carryM };
  }
  return { ...club, totalM };
}
