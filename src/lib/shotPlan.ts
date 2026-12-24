import { dispersionEllipse, effectiveCarryM, type Club } from "./bag";
import type { MetrePoint } from "./osm/types";
import {
  adjustCarryForWind,
  playsLikeMetres,
  type WindVector,
} from "./physics";

export interface ClubOverlayPlan {
  club: Club;
  aim: MetrePoint;
  stillAir: MetrePoint;
  adjusted: MetrePoint;
  ellipse1: { rx: number; ry: number };
  ellipse2: { rx: number; ry: number };
  carryDeltaMetres: number;
  driftMetres: number;
  playsLikeMetres: number;
}

/** Tee shot aimed straight up the hole frame, then shifted by bias and wind. */
export function planClubShot(
  club: Club,
  wind: WindVector | null,
  shotBearingDeg: number,
  holeLengthMetres: number,
): ClubOverlayPlan {
  const carryMetres = effectiveCarryM(club);
  const stillAir = { x: club.biasMetres, y: carryMetres };
  const adjustment = wind
    ? adjustCarryForWind(carryMetres, wind, shotBearingDeg)
    : {
        carryDeltaMetres: 0,
        driftMetres: 0,
        adjustedCarryMetres: carryMetres,
      };
  const ellipse1 = dispersionEllipse(club, 1);
  const ellipse2 = dispersionEllipse(club, 2);
  return {
    club,
    aim: { x: 0, y: carryMetres },
    stillAir,
    adjusted: {
      x: club.biasMetres + adjustment.driftMetres,
      y: adjustment.adjustedCarryMetres,
    },
    ellipse1: {
      rx: ellipse1.radiusXMetres,
      ry: ellipse1.radiusYMetres,
    },
    ellipse2: {
      rx: ellipse2.radiusXMetres,
      ry: ellipse2.radiusYMetres,
    },
    carryDeltaMetres: adjustment.carryDeltaMetres,
    driftMetres: adjustment.driftMetres,
    playsLikeMetres: wind
      ? playsLikeMetres(holeLengthMetres, wind, shotBearingDeg)
      : holeLengthMetres,
  };
}
