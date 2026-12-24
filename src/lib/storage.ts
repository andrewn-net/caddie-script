import type { DistanceUnit } from "./units";
import type { CoursePack } from "./osm/types";
import { isCoursePack } from "./osm/pack";

const PREFIX = "caddie-script:";

export const STORAGE_KEYS = {
  units: `${PREFIX}units`,
  course: `${PREFIX}course`,
  scorecard: (courseId: string) => `${PREFIX}scorecard:${courseId}`,
  overpass: (bbox: string) => `${PREFIX}overpass:${bbox}`,
} as const;

export interface ScorecardHole {
  par: number | null;
  strokeIndex: number | null;
}

export type Scorecard = Record<string, ScorecardHole>;

function storageAvailable(): boolean {
  return typeof localStorage !== "undefined";
}

function readJson<T>(key: string): T | null {
  if (!storageAvailable()) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  if (!storageAvailable()) return;
  localStorage.setItem(key, JSON.stringify(value));
}

export function loadUnits(): DistanceUnit {
  if (!storageAvailable()) return "metres";
  const value = localStorage.getItem(STORAGE_KEYS.units);
  return value === "yards" ? "yards" : "metres";
}

export function saveUnits(unit: DistanceUnit): void {
  if (!storageAvailable()) return;
  localStorage.setItem(STORAGE_KEYS.units, unit);
}

export function loadCachedCourse(): CoursePack | null {
  const value = readJson<unknown>(STORAGE_KEYS.course);
  return isCoursePack(value) ? value : null;
}

export function saveCachedCourse(pack: CoursePack): void {
  writeJson(STORAGE_KEYS.course, pack);
}

export function loadScorecard(courseId: string): Scorecard {
  return readJson<Scorecard>(STORAGE_KEYS.scorecard(courseId)) ?? {};
}

export function saveScorecard(courseId: string, scorecard: Scorecard): void {
  writeJson(STORAGE_KEYS.scorecard(courseId), scorecard);
}

export function loadOverpassCache(bbox: string): unknown | null {
  return readJson(STORAGE_KEYS.overpass(bbox));
}

export function saveOverpassCache(bbox: string, payload: unknown): void {
  writeJson(STORAGE_KEYS.overpass(bbox), payload);
}
