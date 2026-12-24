export {
  compassLabel,
  kmhToMs,
  msToKmh,
  normalizeDeg,
  signedDeltaDeg,
  toRad,
} from "./angles";
export {
  CROSSWIND_DRIFT_PER_MS_PER_METRE,
  HEADWIND_CARRY_FRACTION_PER_MS,
  TAILWIND_CARRY_FRACTION_PER_MS,
  adjustCarryForWind,
  bearingToHoleFrame,
  carryDeltaMetres,
  crosswindDriftMetres,
  decomposeWind,
  playsLikeMetres,
  windTowardDeg,
} from "./wind";
export type {
  ShotWindComponents,
  WindShotAdjustment,
  WindVector,
} from "./wind";
