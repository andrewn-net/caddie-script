import { effectiveCarryM } from "./rollout";
import type {
  Club,
  DispersionEllipse,
  RandomSource,
  SampledShot,
} from "./types";

/** Mulberry32: compact 32-bit seeded PRNG for repeatable Day 3 samples. */
export function createSeededRng(seed: number): RandomSource {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Box–Muller transform. Consumes two uniforms in (0, 1] and returns one
 * standard normal deviate. A zero uniform is nudged so log() stays finite.
 */
export function gaussianSample(rng: RandomSource): number {
  const u = Math.max(rng(), Number.EPSILON);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function dispersionEllipse(club: Club, sigma: 1 | 2): DispersionEllipse {
  return {
    radiusXMetres: club.lateralSdMetres * sigma,
    radiusYMetres: club.longitudinalSdMetres * sigma,
    sigma,
  };
}

/**
 * Draw one independent Gaussian shot around the club's mean carry and bias.
 * Longitudinal and lateral errors are uncorrelated in this Day 2 model.
 */
export function sampleShot(club: Club, rng: RandomSource): SampledShot {
  return {
    xMetres: club.biasMetres + club.lateralSdMetres * gaussianSample(rng),
    yMetres: effectiveCarryM(club) + club.longitudinalSdMetres * gaussianSample(rng),
  };
}

export function sampleShots(
  club: Club,
  count: number,
  rng: RandomSource,
): SampledShot[] {
  const shots: SampledShot[] = [];
  for (let i = 0; i < count; i += 1) {
    shots.push(sampleShot(club, rng));
  }
  return shots;
}
