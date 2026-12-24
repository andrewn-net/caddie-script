import type { BagProfile, Club } from "./types";

function club(
  id: string,
  name: string,
  shortLabel: string,
  carryM: number,
  longitudinalSdMetres: number,
  lateralSdMetres: number,
  biasMetres = 0,
): Club {
  return {
    id,
    name,
    shortLabel,
    carryM,
    totalM: null,
    longitudinalSdMetres,
    lateralSdMetres,
    biasMetres,
  };
}

/**
 * Sensible mid-handicap starter bag. Distances are typical amateur carries
 * in metres; totals are auto-estimated from the rollout table until the
 * golfer enters a measured total.
 */
export const DEFAULT_BAG: BagProfile = {
  clubs: [
    club("dr", "Driver", "Dr", 210, 12, 18, 4),
    club("3w", "3-wood", "3W", 195, 10, 16, 3),
    club("5w", "5-wood", "5W", 180, 9, 14, 2),
    club("4h", "4-hybrid", "4H", 170, 8, 12, 1),
    club("5i", "5-iron", "5i", 160, 8, 11, 1),
    club("6i", "6-iron", "6i", 150, 7, 10, 0),
    club("7i", "7-iron", "7i", 140, 6, 9, 0),
    club("8i", "8-iron", "8i", 128, 6, 8, 0),
    club("9i", "9-iron", "9i", 116, 5, 7, 0),
    club("pw", "Pitching wedge", "PW", 104, 5, 6, 0),
    club("gw", "Gap wedge", "GW", 90, 4, 6, 0),
    club("sw", "Sand wedge", "SW", 75, 4, 5, 0),
    club("lw", "Lob wedge", "LW", 60, 4, 5, 0),
  ],
};

export function cloneDefaultBag(): BagProfile {
  return {
    clubs: DEFAULT_BAG.clubs.map((item) => ({ ...item })),
  };
}

export function createClubId(): string {
  return `club-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function blankClub(): Club {
  return {
    id: createClubId(),
    name: "New club",
    shortLabel: "NC",
    carryM: 140,
    totalM: null,
    longitudinalSdMetres: 6,
    lateralSdMetres: 9,
    biasMetres: 0,
  };
}
