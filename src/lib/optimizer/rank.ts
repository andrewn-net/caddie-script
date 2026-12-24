import type { SimulatedCandidate } from "./simulate";
import { toCandidateResult } from "./simulate";
import type { CandidateResult, Strategy } from "./types";

/**
 * Strategy weights on blowup rate.
 * Safe pays a large cost for double-bogey risk; aggressive mostly ignores it.
 */
export const STRATEGY_BLOWUP_WEIGHT: Record<Strategy, number> = {
  safe: 1.85,
  balanced: 0.62,
  aggressive: 0.12,
};

export const STRATEGY_PENALTY_WEIGHT: Record<Strategy, number> = {
  safe: 0.9,
  balanced: 0.28,
  aggressive: 0.05,
};

/** Extra cost on water + wood miss rate so the dial can see hazard shape. */
export const STRATEGY_HAZARD_WEIGHT: Record<Strategy, number> = {
  safe: 0.95,
  balanced: 0.32,
  aggressive: 0.05,
};

export function objectiveFor(
  simulated: SimulatedCandidate,
  strategy: Strategy,
): number {
  const hazardRate = simulated.surfaces.water + 0.65 * simulated.surfaces.wood;
  return (
    simulated.expectedScore +
    STRATEGY_BLOWUP_WEIGHT[strategy] * simulated.blowupRate +
    STRATEGY_PENALTY_WEIGHT[strategy] * simulated.penaltyRate +
    STRATEGY_HAZARD_WEIGHT[strategy] * hazardRate
  );
}

function similarLine(a: CandidateResult, b: CandidateResult): boolean {
  const sameClub = a.candidate.club.id === b.candidate.club.id;
  const offsetGap = Math.abs(
    a.candidate.aim.offsetMetres - b.candidate.aim.offsetMetres,
  );
  if (sameClub && offsetGap < 5) return true;
  if (
    a.candidate.club.shortLabel === b.candidate.club.shortLabel &&
    a.candidate.aim.label === b.candidate.aim.label
  ) {
    return true;
  }
  return false;
}

/** Keep the top pick plus 3 meaningfully different alternatives. */
export function dedupeRanked(
  ranked: CandidateResult[],
  limit = 4,
): CandidateResult[] {
  const kept: CandidateResult[] = [];
  for (const item of ranked) {
    if (kept.some((existing) => similarLine(existing, item))) continue;
    kept.push(item);
    if (kept.length >= limit) break;
  }
  if (kept.length === 0 && ranked[0]) kept.push(ranked[0]);
  return kept;
}

export function rankCandidates(
  simulated: SimulatedCandidate[],
  strategy: Strategy,
): CandidateResult[] {
  const scored = simulated
    .map((item) => toCandidateResult(item, objectiveFor(item, strategy), strategy))
    .sort((a, b) => {
      if (a.objective !== b.objective) return a.objective - b.objective;
      return a.expectedScore - b.expectedScore;
    });
  return scored;
}
