import {
  createSeededRng,
  dispersionEllipse,
  effectiveCarryM,
  sampleShot,
} from "../bag";
import { adjustCarryForWind } from "../physics";
import { aimFrameToHole, ellipseRotationDeg } from "./geometry";
import { buildRationale } from "./labels";
import { resolvePar } from "./par";
import {
  CLOUD_POINT_COUNT,
  DEFAULT_OPTIMIZER_SEED,
  hashSeed,
  SHOTS_PER_CANDIDATE,
} from "./seed";
import { scoreLanding } from "./strokes";
import {
  buildSurfaceIndex,
  classifySurface,
  emptyBreakdown,
  type SurfaceIndex,
} from "./surface";
import type {
  CandidateResult,
  CloudPoint,
  OptimizeHoleInput,
  ShotCandidate,
  SurfaceBreakdown,
} from "./types";

export interface SimulatedCandidate {
  candidate: ShotCandidate;
  shots: number;
  expectedStrokes: number;
  expectedScore: number;
  blowupRate: number;
  penaltyRate: number;
  surfaces: SurfaceBreakdown;
  meanLanding: { x: number; y: number };
  stillAir: { x: number; y: number };
  adjustedAim: { x: number; y: number };
  ellipse1: { rx: number; ry: number; rotationDeg: number };
  ellipse2: { rx: number; ry: number; rotationDeg: number };
  cloud: CloudPoint[];
}

function breakdownFromCounts(
  counts: Record<keyof SurfaceBreakdown, number>,
  shots: number,
): SurfaceBreakdown {
  return {
    water: counts.water / shots,
    green: counts.green / shots,
    bunker: counts.bunker / shots,
    fairway: counts.fairway / shots,
    wood: counts.wood / shots,
    rough: counts.rough / shots,
  };
}

function windAdjustShot(
  carryMetres: number,
  lateralMetres: number,
  input: OptimizeHoleInput,
  bearingDeg: number,
): { along: number; lateral: number } {
  if (!input.wind || input.wind.speedKmh <= 0) {
    return { along: Math.max(0, carryMetres), lateral: lateralMetres };
  }
  const adjustment = adjustCarryForWind(carryMetres, input.wind, bearingDeg);
  return {
    along: adjustment.adjustedCarryMetres,
    lateral: lateralMetres + adjustment.driftMetres,
  };
}

export function candidateSeed(
  input: OptimizeHoleInput,
  candidate: ShotCandidate,
): number {
  return hashSeed([
    input.seed ?? DEFAULT_OPTIMIZER_SEED,
    input.holeRef,
    candidate.club.id,
    candidate.aim.id,
    effectiveCarryM(candidate.club).toFixed(2),
    input.wind?.speedKmh.toFixed(2) ?? "calm",
    input.wind?.directionFromDeg.toFixed(1) ?? "na",
  ]);
}

/**
 * Place the mean landing for a candidate after bias and wind, using the
 * candidate's actual aim bearing rather than the raw tee-to-green axis.
 */
export function meanLandingForCandidate(
  input: OptimizeHoleInput,
  candidate: ShotCandidate,
): {
  stillAir: { x: number; y: number };
  adjusted: { x: number; y: number };
} {
  const carryMetres = effectiveCarryM(candidate.club);
  const stillAir = aimFrameToHole(
    carryMetres,
    candidate.club.biasMetres,
    candidate.aim.target,
  );
  const windy = windAdjustShot(
    carryMetres,
    candidate.club.biasMetres,
    input,
    candidate.aim.bearingDeg,
  );
  return {
    stillAir,
    adjusted: aimFrameToHole(windy.along, windy.lateral, candidate.aim.target),
  };
}

export function simulateCandidate(
  input: OptimizeHoleInput,
  candidate: ShotCandidate,
  index: SurfaceIndex,
  par: number,
  shots = input.shotsPerCandidate ?? SHOTS_PER_CANDIDATE,
): SimulatedCandidate {
  const rng = createSeededRng(candidateSeed(input, candidate));
  const counts = emptyBreakdown();
  const cloud: CloudPoint[] = [];
  const cloudStride = Math.max(1, Math.floor(shots / CLOUD_POINT_COUNT));
  let scoreSum = 0;
  let remainingSum = 0;
  let blowups = 0;
  let penalties = 0;
  let meanX = 0;
  let meanY = 0;

  for (let i = 0; i < shots; i += 1) {
    const sample = sampleShot(candidate.club, rng);
    const windy = windAdjustShot(
      sample.yMetres,
      sample.xMetres,
      input,
      candidate.aim.bearingDeg,
    );
    const landing = aimFrameToHole(
      windy.along,
      windy.lateral,
      candidate.aim.target,
    );
    const surface = classifySurface(landing, index);
    const scored = scoreLanding(surface, landing, input.pin, par);
    counts[surface] += 1;
    scoreSum += scored.holeScore;
    remainingSum += scored.expectedRemaining;
    if (scored.blowup) blowups += 1;
    if (scored.penaltyStrokes > 0) penalties += 1;
    meanX += landing.x;
    meanY += landing.y;
    if (cloud.length < CLOUD_POINT_COUNT && i % cloudStride === 0) {
      cloud.push({ x: landing.x, y: landing.y, surface });
    }
  }

  const means = meanLandingForCandidate(input, candidate);
  const rotationDeg = ellipseRotationDeg(candidate.aim.target);
  const ellipse1 = dispersionEllipse(candidate.club, 1);
  const ellipse2 = dispersionEllipse(candidate.club, 2);

  return {
    candidate,
    shots,
    expectedStrokes: remainingSum / shots,
    expectedScore: scoreSum / shots,
    blowupRate: blowups / shots,
    penaltyRate: penalties / shots,
    surfaces: breakdownFromCounts(counts, shots),
    meanLanding: { x: meanX / shots, y: meanY / shots },
    stillAir: means.stillAir,
    adjustedAim: means.adjusted,
    ellipse1: {
      rx: ellipse1.radiusXMetres,
      ry: ellipse1.radiusYMetres,
      rotationDeg,
    },
    ellipse2: {
      rx: ellipse2.radiusXMetres,
      ry: ellipse2.radiusYMetres,
      rotationDeg,
    },
    cloud,
  };
}

export function simulateHoleCandidates(
  input: OptimizeHoleInput,
  candidates: ShotCandidate[],
): SimulatedCandidate[] {
  const index = buildSurfaceIndex(input);
  const par = resolvePar(input.lengthMetres, input.userPar, input.osmPar).par;
  return candidates.map((candidate) =>
    simulateCandidate(input, candidate, index, par),
  );
}

export function toCandidateResult(
  simulated: SimulatedCandidate,
  objective: number,
  strategy: OptimizeHoleInput["strategy"],
): CandidateResult {
  const result: CandidateResult = {
    ...simulated,
    objective,
    rationale: "",
  };
  result.rationale = buildRationale(result, strategy);
  return result;
}
