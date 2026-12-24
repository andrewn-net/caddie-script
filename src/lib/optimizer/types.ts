import type { Club } from "../bag";
import type { MetrePoint } from "../osm/types";
import type { WindVector } from "../physics";

/** Overlap priority when a landing sits in more than one OSM polygon. */
export type SurfaceLie =
  | "water"
  | "green"
  | "bunker"
  | "fairway"
  | "wood"
  | "rough";

export const SURFACE_PRIORITY: readonly SurfaceLie[] = [
  "water",
  "green",
  "bunker",
  "fairway",
  "wood",
  "rough",
] as const;

export type Strategy = "safe" | "balanced" | "aggressive";

export const STRATEGIES: readonly Strategy[] = [
  "safe",
  "balanced",
  "aggressive",
] as const;

export type ParSource = "user" | "osm" | "inferred";

export interface ResolvedPar {
  par: number;
  source: ParSource;
}

export type AimKind =
  | "left-edge"
  | "left-centre"
  | "centre"
  | "right-centre"
  | "right-edge"
  | "pin"
  | "pin-left"
  | "pin-right"
  | "hazard-avoid";

export interface AimLine {
  id: string;
  kind: AimKind;
  /** Lateral offset in the hole frame. Negative = left. Metres. */
  offsetMetres: number;
  /** Intended still-air target in local hole metres. */
  target: MetrePoint;
  /** Geographic bearing of this aim, 0° = north, clockwise. */
  bearingDeg: number;
  /** Short human label, e.g. `L-ctr` or `pin R`. */
  label: string;
}

export interface ShotCandidate {
  id: string;
  club: Club;
  aim: AimLine;
}

export interface SurfaceBreakdown {
  water: number;
  green: number;
  bunker: number;
  fairway: number;
  wood: number;
  rough: number;
}

export interface CloudPoint {
  x: number;
  y: number;
  surface: SurfaceLie;
}

export interface CandidateResult {
  candidate: ShotCandidate;
  shots: number;
  expectedStrokes: number;
  expectedScore: number;
  blowupRate: number;
  penaltyRate: number;
  surfaces: SurfaceBreakdown;
  meanLanding: MetrePoint;
  stillAir: MetrePoint;
  adjustedAim: MetrePoint;
  ellipse1: { rx: number; ry: number; rotationDeg: number };
  ellipse2: { rx: number; ry: number; rotationDeg: number };
  cloud: CloudPoint[];
  objective: number;
  rationale: string;
}

export interface HoleOptimization {
  holeRef: number;
  par: ResolvedPar;
  strategy: Strategy;
  recommended: CandidateResult;
  alternatives: CandidateResult[];
  ranked: CandidateResult[];
  cue: string;
  candidateCount: number;
  shotCount: number;
  elapsedMs: number;
}

export interface OptimizeHoleInput {
  holeRef: number;
  lengthMetres: number;
  axisBearingDeg: number;
  pin: MetrePoint;
  green: MetrePoint[] | null;
  fairways: MetrePoint[][];
  bunkers: MetrePoint[][];
  water: MetrePoint[][];
  woods: MetrePoint[][];
  trees: MetrePoint[];
  clubs: Club[];
  wind: WindVector | null;
  userPar?: number | null;
  osmPar?: number | null;
  strategy: Strategy;
  seed?: number;
  shotsPerCandidate?: number;
}

export interface CourseCompileInput {
  holes: OptimizeHoleInput[];
}
