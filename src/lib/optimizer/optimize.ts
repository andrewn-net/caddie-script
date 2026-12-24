import type { HolePack } from "../osm/types";
import { effectiveCarryM, type Club } from "../bag";
import type { WindVector } from "../physics";
import { generateCandidates } from "./candidates";
import { buildCue } from "./labels";
import { resolvePar } from "./par";
import { dedupeRanked, rankCandidates } from "./rank";
import { simulateHoleCandidates, type SimulatedCandidate } from "./simulate";
import { DEFAULT_OPTIMIZER_SEED, SHOTS_PER_CANDIDATE } from "./seed";
import type {
  HoleOptimization,
  OptimizeHoleInput,
  Strategy,
} from "./types";

const simulationCache = new Map<string, SimulatedCandidate[]>();

function bagSignature(clubs: Club[]): string {
  return clubs
    .map(
      (club) =>
        `${club.id}:${effectiveCarryM(club)}:${club.longitudinalSdMetres}:${club.lateralSdMetres}:${club.biasMetres}`,
    )
    .join("|");
}

function windSignature(wind: WindVector | null): string {
  if (!wind) return "calm";
  return `${wind.speedKmh.toFixed(2)}:${wind.directionFromDeg.toFixed(1)}:${wind.gustsKmh ?? ""}`;
}

export function simulationSignature(input: OptimizeHoleInput): string {
  return [
    input.holeRef,
    input.lengthMetres.toFixed(2),
    input.axisBearingDeg.toFixed(2),
    input.pin.x.toFixed(2),
    input.pin.y.toFixed(2),
    input.userPar ?? "",
    input.osmPar ?? "",
    bagSignature(input.clubs),
    windSignature(input.wind),
    input.seed ?? DEFAULT_OPTIMIZER_SEED,
    input.shotsPerCandidate ?? SHOTS_PER_CANDIDATE,
  ].join("::");
}

export function holeToOptimizeInput(
  hole: HolePack,
  clubs: Club[],
  wind: WindVector | null,
  strategy: Strategy,
  userPar?: number | null,
): OptimizeHoleInput {
  const pin =
    hole.local.pin ??
    hole.local.centerline[hole.local.centerline.length - 1] ?? {
      x: 0,
      y: hole.lengthMetres,
    };
  return {
    holeRef: hole.ref,
    lengthMetres: hole.lengthMetres,
    axisBearingDeg: hole.local.axisBearingDeg,
    pin,
    green: hole.local.green,
    fairways: hole.local.fairways,
    bunkers: hole.local.bunkers,
    water: hole.local.water,
    woods: hole.local.woods,
    trees: hole.local.trees,
    clubs,
    wind,
    userPar: userPar ?? null,
    osmPar: hole.par,
    strategy,
  };
}

function cachedSimulations(input: OptimizeHoleInput): SimulatedCandidate[] {
  const key = simulationSignature(input);
  const hit = simulationCache.get(key);
  if (hit) return hit;
  const candidates = generateCandidates(input);
  const simulated = simulateHoleCandidates(input, candidates);
  simulationCache.set(key, simulated);
  if (simulationCache.size > 48) {
    const first = simulationCache.keys().next().value;
    if (first) simulationCache.delete(first);
  }
  return simulated;
}

export function clearOptimizerCache(): void {
  simulationCache.clear();
}

export function optimizeHole(input: OptimizeHoleInput): HoleOptimization {
  const started = Date.now();
  const simulated = cachedSimulations(input);
  if (simulated.length === 0) {
    throw new Error(`No optimizer candidates for hole ${input.holeRef}`);
  }
  const ranked = rankCandidates(simulated, input.strategy);
  const distinct = dedupeRanked(ranked, 4);
  const recommended = distinct[0];
  const alternatives = distinct.slice(1);
  const par = resolvePar(input.lengthMetres, input.userPar, input.osmPar);
  return {
    holeRef: input.holeRef,
    par,
    strategy: input.strategy,
    recommended,
    alternatives,
    ranked: distinct,
    cue: buildCue(input.holeRef, recommended, input),
    candidateCount: simulated.length,
    shotCount: simulated.reduce((sum, item) => sum + item.shots, 0),
    elapsedMs: Date.now() - started,
  };
}

/** Compile every hole for Day 4 cue / print export. */
export function compileCourse(
  holes: OptimizeHoleInput[],
): HoleOptimization[] {
  return holes.map((hole) => optimizeHole(hole));
}

export function compileCourseCues(plans: HoleOptimization[]): string[] {
  return plans.map((plan) => plan.cue);
}
