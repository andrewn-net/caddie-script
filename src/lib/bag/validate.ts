import type { BagProfile, Club } from "./types";

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function isClub(value: unknown): value is Club {
  if (!value || typeof value !== "object") return false;
  const club = value as Club;
  return (
    typeof club.id === "string" &&
    club.id.length > 0 &&
    typeof club.name === "string" &&
    typeof club.shortLabel === "string" &&
    isFiniteNumber(club.carryMetres) &&
    club.carryMetres > 0 &&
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
  return {
    id: club.id,
    name: club.name.trim() || "Club",
    shortLabel: club.shortLabel.trim().slice(0, 4) || "CL",
    carryMetres: Math.max(1, club.carryMetres),
    longitudinalSdMetres: Math.max(0, club.longitudinalSdMetres),
    lateralSdMetres: Math.max(0, club.lateralSdMetres),
    biasMetres: club.biasMetres,
  };
}
