import {
  holeToOptimizeInput,
  hazardCue,
  resolvePar,
  type HoleOptimization,
  type Strategy,
} from "../optimizer";
import type { Club } from "../bag";
import type { CoursePack, HolePack } from "../osm/types";
import { playsLikeMetres, type WindVector } from "../physics";
import type { Scorecard } from "../storage";
import { formatDistance, type DistanceUnit } from "../units";
import { formatWindHeader, formatWatchCueLine, strategyLabel } from "./watchCues";

export const OSM_ATTRIBUTION =
  "Map data © OpenStreetMap contributors, available under the Open Database License (ODbL).";
export const OPEN_METEO_ATTRIBUTION =
  "Weather from Open-Meteo, licensed under Creative Commons Attribution 4.0 (CC BY 4.0).";

export interface PocketCardHoleRow {
  ref: number;
  par: number;
  parSource: "user" | "osm" | "inferred";
  parLabel: string;
  distLabel: string;
  playsLikeLabel: string;
  clubAim: string;
  missHazard: string;
  watchCue: string;
}

export interface PocketCardModel {
  courseName: string;
  dateLabel: string;
  windLabel: string;
  strategyLabel: string;
  unitLabel: string;
  holes: PocketCardHoleRow[];
  leftColumn: PocketCardHoleRow[];
  rightColumn: PocketCardHoleRow[];
  attributions: [string, string];
}

export interface PocketCardInput {
  pack: CoursePack;
  plans: HoleOptimization[];
  clubs: Club[];
  wind: WindVector | null;
  strategy: Strategy;
  unit: DistanceUnit;
  date: string;
  hour: number;
  scorecard: Scorecard;
}

function missLabel(
  hole: HolePack,
  plan: HoleOptimization,
  clubs: Club[],
  wind: WindVector | null,
  userPar: number | null,
): string {
  const input = holeToOptimizeInput(hole, clubs, wind, plan.strategy, userPar);
  const hazard = hazardCue(input, plan.recommended.meanLanding);
  if (hazard) return hazard;
  const surfaces = plan.recommended.surfaces;
  if (surfaces.water >= 0.04) return `water ${Math.round(surfaces.water * 100)}%`;
  if (surfaces.wood >= 0.08) return `woods ${Math.round(surfaces.wood * 100)}%`;
  if (surfaces.bunker >= 0.08) {
    return `bunker ${Math.round(surfaces.bunker * 100)}%`;
  }
  if (surfaces.rough >= 0.2) return `rough ${Math.round(surfaces.rough * 100)}%`;
  return "fairway miss";
}

function parLabel(par: number, source: PocketCardHoleRow["parSource"]): string {
  if (source === "user") return String(par);
  if (source === "osm") return String(par);
  return `${par}*`;
}

export function buildPocketCard(input: PocketCardInput): PocketCardModel {
  const hour = String(Math.min(23, Math.max(0, Math.trunc(input.hour)))).padStart(
    2,
    "0",
  );
  const holes: PocketCardHoleRow[] = input.pack.holes.map((hole) => {
    const plan =
      input.plans.find((item) => item.holeRef === hole.ref) ?? input.plans[0];
    const score = input.scorecard[String(hole.ref)];
    const userPar = score?.par ?? null;
    const resolved = resolvePar(hole.lengthMetres, userPar, hole.par);
    const par = resolved.par;
    const parSource = resolved.source;
    const playsLike = input.wind
      ? playsLikeMetres(hole.lengthMetres, input.wind, hole.local.axisBearingDeg)
      : hole.lengthMetres;
    const rec = plan?.recommended;
    return {
      ref: hole.ref,
      par,
      parSource,
      parLabel: parLabel(par, parSource),
      distLabel: formatDistance(hole.lengthMetres, input.unit),
      playsLikeLabel: formatDistance(playsLike, input.unit),
      clubAim: rec
        ? `${rec.candidate.club.shortLabel} · ${rec.candidate.aim.label}`
        : "—",
      missHazard: plan
        ? missLabel(hole, plan, input.clubs, input.wind, userPar)
        : "—",
      watchCue: plan
        ? formatWatchCueLine(
            { ref: hole.ref, lengthMetres: hole.lengthMetres, plan },
            input.unit,
          )
        : `H${hole.ref}`,
    };
  });

  const split = Math.ceil(holes.length / 2);
  return {
    courseName: input.pack.course.name,
    dateLabel: `${input.date} ${hour}:00`,
    windLabel: formatWindHeader(input.wind),
    strategyLabel: strategyLabel(input.strategy),
    unitLabel: input.unit === "yards" ? "yards" : "metres",
    holes,
    leftColumn: holes.slice(0, split),
    rightColumn: holes.slice(split),
    attributions: [OSM_ATTRIBUTION, OPEN_METEO_ATTRIBUTION],
  };
}
