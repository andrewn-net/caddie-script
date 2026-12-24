import type { DistanceUnit } from "./units";
import type { CoursePack } from "./osm/types";
import { isCoursePack } from "./osm/pack";
import { cloneDefaultBag, migrateBag, type BagProfile } from "./bag";
import type { Strategy } from "./optimizer/types";

const PREFIX = "caddie-script:";

export const STORAGE_KEYS = {
  units: `${PREFIX}units`,
  course: `${PREFIX}course`,
  scorecard: (courseId: string) => `${PREFIX}scorecard:${courseId}`,
  overpass: (bbox: string) => `${PREFIX}overpass:${bbox}`,
  bag: `${PREFIX}bag`,
  selectedClub: `${PREFIX}selected-club`,
  teeTime: `${PREFIX}tee-time`,
  windOverride: `${PREFIX}wind-override`,
  clubOverlay: `${PREFIX}club-overlay`,
  weather: (cacheId: string) => `${PREFIX}weather:${cacheId}`,
  strategy: `${PREFIX}strategy`,
  optimizerOverlay: `${PREFIX}optimizer-overlay`,
} as const;

export interface TeeTimePreference {
  date: string;
  hour: number;
}

export interface StoredWindOverride {
  enabled: boolean;
  speedKmh: number;
  directionFromDeg: number;
  gustsKmh: number;
}

const DEFAULT_WIND_OVERRIDE: StoredWindOverride = {
  enabled: false,
  speedKmh: 15,
  directionFromDeg: 180,
  gustsKmh: 22,
};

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

export function loadBag(): BagProfile {
  const value = readJson<unknown>(STORAGE_KEYS.bag);
  const migrated = migrateBag(value);
  return migrated && migrated.clubs.length > 0 ? migrated : cloneDefaultBag();
}

export function saveBag(bag: BagProfile): void {
  writeJson(STORAGE_KEYS.bag, bag);
}

export function loadSelectedClubId(): string | null {
  if (!storageAvailable()) return null;
  return localStorage.getItem(STORAGE_KEYS.selectedClub);
}

export function saveSelectedClubId(clubId: string): void {
  if (!storageAvailable()) return;
  localStorage.setItem(STORAGE_KEYS.selectedClub, clubId);
}

export function loadTeeTime(): TeeTimePreference | null {
  return readJson<TeeTimePreference>(STORAGE_KEYS.teeTime);
}

export function saveTeeTime(teeTime: TeeTimePreference): void {
  writeJson(STORAGE_KEYS.teeTime, teeTime);
}

export function loadWindOverride(): StoredWindOverride {
  const value = readJson<StoredWindOverride>(STORAGE_KEYS.windOverride);
  if (
    value &&
    typeof value.enabled === "boolean" &&
    Number.isFinite(value.speedKmh) &&
    Number.isFinite(value.directionFromDeg) &&
    Number.isFinite(value.gustsKmh)
  ) {
    return value;
  }
  return { ...DEFAULT_WIND_OVERRIDE };
}

export function saveWindOverride(override: StoredWindOverride): void {
  writeJson(STORAGE_KEYS.windOverride, override);
}

export function loadClubOverlay(): boolean {
  if (!storageAvailable()) return true;
  const value = localStorage.getItem(STORAGE_KEYS.clubOverlay);
  return value !== "off";
}

export function saveClubOverlay(enabled: boolean): void {
  if (!storageAvailable()) return;
  localStorage.setItem(STORAGE_KEYS.clubOverlay, enabled ? "on" : "off");
}

export function loadStrategy(): Strategy {
  if (!storageAvailable()) return "balanced";
  const value = localStorage.getItem(STORAGE_KEYS.strategy);
  if (value === "safe" || value === "balanced" || value === "aggressive") {
    return value;
  }
  return "balanced";
}

export function saveStrategy(strategy: Strategy): void {
  if (!storageAvailable()) return;
  localStorage.setItem(STORAGE_KEYS.strategy, strategy);
}

export function loadOptimizerOverlay(): boolean {
  if (!storageAvailable()) return true;
  const value = localStorage.getItem(STORAGE_KEYS.optimizerOverlay);
  return value !== "off";
}

export function saveOptimizerOverlay(enabled: boolean): void {
  if (!storageAvailable()) return;
  localStorage.setItem(STORAGE_KEYS.optimizerOverlay, enabled ? "on" : "off");
}

export function loadWeatherCache(cacheId: string): unknown | null {
  return readJson(STORAGE_KEYS.weather(cacheId));
}

export function saveWeatherCache(cacheId: string, forecast: unknown): void {
  writeJson(STORAGE_KEYS.weather(cacheId), forecast);
}
