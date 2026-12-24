export { generateCandidates, isReachableHole } from "./candidates";
export {
  compileCourse,
  compileCourseCues,
  clearOptimizerCache,
  holeToOptimizeInput,
  optimizeHole,
  simulationSignature,
} from "./optimize";
export { inferParFromLength, resolvePar, PAR3_MAX_METRES, PAR4_MAX_METRES } from "./par";
export {
  STRATEGY_BLOWUP_WEIGHT,
  STRATEGY_HAZARD_WEIGHT,
  STRATEGY_PENALTY_WEIGHT,
  objectiveFor,
} from "./rank";
export {
  CLOUD_POINT_COUNT,
  DEFAULT_OPTIMIZER_SEED,
  SHOTS_PER_CANDIDATE,
} from "./seed";
export {
  expectedStrokesToHoleOut,
  puttingStrokes,
  scoreLanding,
  WATER_PENALTY_STROKES,
  WATER_RECOVERY_METRES,
  WOOD_RECOVERY_METRES,
  WOOD_STROKE_PENALTY,
  AMATEUR_FULL_SHOT_BUMP,
} from "./strokes";
export {
  buildSurfaceIndex,
  classifySurface,
  pointInMetreRing,
  SURFACE_PRIORITY_NOTE,
} from "./surface";
export { meanLandingForCandidate, simulateCandidate } from "./simulate";
export { aimBearingDeg, aimFrameToHole } from "./geometry";
export {
  buildCue,
  formatSurfaceBreakdown,
  hazardCue,
  windCue,
} from "./labels";
export type {
  AimLine,
  CandidateResult,
  CloudPoint,
  HoleOptimization,
  OptimizeHoleInput,
  ResolvedPar,
  ShotCandidate,
  Strategy,
  SurfaceBreakdown,
  SurfaceLie,
} from "./types";
export { STRATEGIES, SURFACE_PRIORITY } from "./types";
