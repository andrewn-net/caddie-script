import { compassLabel, type WindVector } from "../physics";
import type { HoleOptimization, Strategy } from "../optimizer";
import { convertDistance, type DistanceUnit } from "../units";
import { unitSuffix } from "./clubDisplay";

export interface WatchCueHole {
  ref: number;
  lengthMetres: number;
  plan: HoleOptimization;
}

export interface WatchCueExportInput {
  courseName: string;
  date: string;
  hour: number;
  wind: WindVector | null;
  strategy: Strategy;
  unit: DistanceUnit;
  holes: WatchCueHole[];
}

const STRATEGY_LABEL: Record<Strategy, string> = {
  safe: "Safe",
  balanced: "Balanced",
  aggressive: "Aggressive",
};

export function strategyLabel(strategy: Strategy): string {
  return STRATEGY_LABEL[strategy];
}

export function formatWindHeader(wind: WindVector | null): string {
  if (!wind || wind.speedKmh < 1) return "calm";
  return `${Math.round(wind.speedKmh)} ${compassLabel(wind.directionFromDeg)}`;
}

export function formatWatchDistance(
  metres: number,
  unit: DistanceUnit,
): string {
  return `${Math.round(convertDistance(metres, unit))}${unitSuffix(unit)}`;
}

function cueBody(plan: HoleOptimization): string {
  return plan.cue.replace(/^H\d+:\s*/, "");
}

/** One compact Apple Watch Notes line, e.g. `H1 Dr L-ctr · 241m · cross L 16`. */
export function formatWatchCueLine(
  hole: WatchCueHole,
  unit: DistanceUnit,
): string {
  const distance = formatWatchDistance(hole.lengthMetres, unit);
  return `H${hole.ref} ${cueBody(hole.plan)} · ${distance}`;
}

export function formatWatchCueHeader(input: WatchCueExportInput): string {
  const hour = String(Math.min(23, Math.max(0, Math.trunc(input.hour)))).padStart(
    2,
    "0",
  );
  return [
    input.courseName,
    `${input.date} ${hour}:00`,
    `Wind ${formatWindHeader(input.wind)}`,
    strategyLabel(input.strategy),
    unitSuffix(input.unit),
  ].join(" · ");
}

export function formatWatchCueLines(input: WatchCueExportInput): string[] {
  return input.holes.map((hole) => formatWatchCueLine(hole, input.unit));
}

/** Header plus 18 one-line cues, ready for Apple Watch Notes / Reminders. */
export function formatWatchCueExport(input: WatchCueExportInput): string {
  return [formatWatchCueHeader(input), ...formatWatchCueLines(input)].join("\n");
}

export const WATCH_CUE_MAX_LINE_LENGTH = 56;
