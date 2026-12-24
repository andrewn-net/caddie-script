import { effectiveCarryM } from "./rollout";
import type { BagProfile, Club } from "./types";

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isOptionalDistance(value: unknown): value is number | null {
  return value === null || (isFiniteNumber(value) && value > 0);
}

export function isClub(value: unknown): value is Club {
  if (!value || typeof value !== "object") return false;
  const club = value as Club;
  return (
    typeof club.id === "string" &&
    club.id.length > 0 &&
    typeof club.name === "string" &&
    typeof club.shortLabel === "string" &&
    isOptionalDistance(club.carryM) &&
    isOptionalDistance(club.totalM) &&
    (club.carryM != null || club.totalM != null) &&
    isFiniteNumber(club.longitudinalSdMetres) &&
    club.longitudinalSdMetres >= 0 &&
    isFiniteNumber(club.lateralSdMetres) &&
    club.lateralSdMetres >= 0 &&
    isFiniteNumber(club.biasMetres)
  );
}

export function isBagProfile(value: unknown): value is BagProfile {
  if (!value || typeof value !== "object") return false;
  const bag = value as BagProfile;
  return Array.isArray(bag.clubs) && bag.clubs.every(isClub);
}

export function sanitizeClub(club: Club): Club {
  const carryM =
    club.carryM != null && Number.isFinite(club.carryM) && club.carryM > 0
      ? club.carryM
      : null;
  const totalM =
    club.totalM != null && Number.isFinite(club.totalM) && club.totalM > 0
      ? club.totalM
      : null;
  const next: Club = {
    id: club.id,
    name: club.name.trim() || "Club",
    shortLabel: club.shortLabel.trim().slice(0, 4) || "CL",
    carryM,
    totalM,
    longitudinalSdMetres: Math.max(0, club.longitudinalSdMetres),
    lateralSdMetres: Math.max(0, club.lateralSdMetres),
    biasMetres: club.biasMetres,
  };
  if (next.carryM == null && next.totalM == null) {
    next.carryM = Math.max(1, effectiveCarryM(club));
  }
  return next;
}

interface LegacyClub {
  id?: unknown;
  name?: unknown;
  shortLabel?: unknown;
  carryMetres?: unknown;
  carryM?: unknown;
  totalM?: unknown;
  longitudinalSdMetres?: unknown;
  lateralSdMetres?: unknown;
  biasMetres?: unknown;
}

/**
 * Day 2 bags stored a single `carryMetres` field. Treat that as user-entered
 * carry and leave total empty so the rollout table can estimate it.
 */
export function migrateClub(value: unknown): Club | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as LegacyClub;
  if (typeof raw.id !== "string" || raw.id.length === 0) return null;
  if (typeof raw.name !== "string" || typeof raw.shortLabel !== "string") {
    return null;
  }
  if (
    !isFiniteNumber(raw.longitudinalSdMetres) ||
    !isFiniteNumber(raw.lateralSdMetres) ||
    !isFiniteNumber(raw.biasMetres)
  ) {
    return null;
  }

  const hasNewCarry = raw.carryM === null || isFiniteNumber(raw.carryM);
  const hasNewTotal = raw.totalM === null || isFiniteNumber(raw.totalM);
  let carryM: number | null = null;
  let totalM: number | null = null;

  if (hasNewCarry || hasNewTotal) {
    carryM = isFiniteNumber(raw.carryM) && raw.carryM > 0 ? raw.carryM : null;
    totalM = isFiniteNumber(raw.totalM) && raw.totalM > 0 ? raw.totalM : null;
  } else if (isFiniteNumber(raw.carryMetres) && raw.carryMetres > 0) {
    carryM = raw.carryMetres;
    totalM = null;
  }

  const club: Club = {
    id: raw.id,
    name: raw.name,
    shortLabel: raw.shortLabel,
    carryM,
    totalM,
    longitudinalSdMetres: raw.longitudinalSdMetres,
    lateralSdMetres: raw.lateralSdMetres,
    biasMetres: raw.biasMetres,
  };
  return isClub(club) ? club : sanitizeClub(club);
}

export function migrateBag(value: unknown): BagProfile | null {
  if (!value || typeof value !== "object") return null;
  const bag = value as { clubs?: unknown };
  if (!Array.isArray(bag.clubs) || bag.clubs.length === 0) return null;
  const clubs: Club[] = [];
  for (const item of bag.clubs) {
    const club = migrateClub(item);
    if (!club) return null;
    clubs.push(club);
  }
  return { clubs };
}
