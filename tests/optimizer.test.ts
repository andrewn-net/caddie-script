import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { cloneDefaultBag, effectiveCarryM } from "../src/lib/bag";
import { courseFromUnknown } from "../src/lib/courseIo";
import {
  aimBearingDeg,
  aimFrameToHole,
  buildSurfaceIndex,
  classifySurface,
  clearOptimizerCache,
  compileCourse,
  generateCandidates,
  holeToOptimizeInput,
  inferParFromLength,
  meanLandingForCandidate,
  optimizeHole,
  resolvePar,
  SHOTS_PER_CANDIDATE,
} from "../src/lib/optimizer";
import type { OptimizeHoleInput } from "../src/lib/optimizer";
import { decomposeWind } from "../src/lib/physics";

const pack = courseFromUnknown(
  JSON.parse(
    readFileSync(
      resolve(dirname(fileURLToPath(import.meta.url)), "../src/data/queens-park-pack.json"),
      "utf8",
    ),
  ),
);

function rect(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): Array<{ x: number; y: number }> {
  return [
    { x: minX, y: minY },
    { x: maxX, y: minY },
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
  ];
}

function syntheticHazardHole(
  overrides: Partial<OptimizeHoleInput> = {},
): OptimizeHoleInput {
  return {
    holeRef: 99,
    lengthMetres: 280,
    axisBearingDeg: 0,
    pin: { x: 0, y: 280 },
    green: rect(-10, 10, 268, 292),
    fairways: [rect(-12, 12, 40, 268)],
    bunkers: [],
    water: [rect(13, 55, 145, 255)],
    woods: [rect(-58, -22, 145, 255)],
    trees: [],
    clubs: cloneDefaultBag().clubs,
    wind: null,
    userPar: 4,
    osmPar: null,
    strategy: "balanced",
    shotsPerCandidate: 800,
    ...overrides,
  };
}

describe("surface overlap priority", () => {
  const index = buildSurfaceIndex({
    green: rect(-6, 6, 90, 110),
    fairways: [rect(-16, 16, 20, 100)],
    bunkers: [rect(4, 14, 92, 104)],
    water: [rect(-4, 4, 94, 102)],
    woods: [rect(-20, -8, 40, 70)],
    trees: [{ x: 30, y: 50 }],
  });

  it("prefers water over every other overlapping lie", () => {
    expect(classifySurface({ x: 0, y: 98 }, index)).toBe("water");
  });

  it("prefers green over bunker and fairway", () => {
    expect(classifySurface({ x: 5, y: 98 }, index)).toBe("green");
  });

  it("prefers bunker over fairway", () => {
    expect(classifySurface({ x: 12, y: 96 }, index)).toBe("bunker");
  });

  it("prefers fairway over wood, then wood, then rough", () => {
    expect(classifySurface({ x: 0, y: 50 }, index)).toBe("fairway");
    expect(classifySurface({ x: -18, y: 50 }, index)).toBe("wood");
    expect(classifySurface({ x: -12, y: 50 }, index)).toBe("fairway");
    expect(classifySurface({ x: 30, y: 50 }, index)).toBe("wood");
    expect(classifySurface({ x: 40, y: 50 }, index)).toBe("rough");
  });
});

describe("par inference and user override", () => {
  it("infers par from documented length thresholds", () => {
    expect(inferParFromLength(150)).toBe(3);
    expect(inferParFromLength(219.9)).toBe(3);
    expect(inferParFromLength(220)).toBe(4);
    expect(inferParFromLength(429.9)).toBe(4);
    expect(inferParFromLength(430)).toBe(5);
  });

  it("prefers user-editable par over OSM and inference", () => {
    expect(resolvePar(150, 5, 3)).toEqual({ par: 5, source: "user" });
    expect(resolvePar(150, null, 4)).toEqual({ par: 4, source: "osm" });
    expect(resolvePar(150, null, null)).toEqual({ par: 3, source: "inferred" });
  });

  it("changes blowup scoring when the user overrides par", () => {
    clearOptimizerCache();
    const base = syntheticHazardHole({ userPar: null, shotsPerCandidate: 400 });
    const asPar3 = optimizeHole({ ...base, userPar: 3, strategy: "balanced" });
    const asPar5 = optimizeHole({ ...base, userPar: 5, strategy: "balanced" });
    expect(asPar3.par).toEqual({ par: 3, source: "user" });
    expect(asPar5.par.source).toBe("user");
    expect(asPar3.recommended.blowupRate).toBeGreaterThan(
      asPar5.recommended.blowupRate,
    );
  });
});

describe("seeded determinism", () => {
  it("repeats the same recommendation and cloud for identical inputs", () => {
    clearOptimizerCache();
    const hole = pack.holes[0];
    const input = holeToOptimizeInput(
      hole,
      cloneDefaultBag().clubs,
      { speedKmh: 16, directionFromDeg: 220 },
      "balanced",
      null,
    );
    const first = optimizeHole(input);
    clearOptimizerCache();
    const second = optimizeHole(input);
    expect(second.recommended.candidate.id).toBe(first.recommended.candidate.id);
    expect(second.recommended.expectedScore).toBe(first.recommended.expectedScore);
    expect(second.recommended.blowupRate).toBe(first.recommended.blowupRate);
    expect(second.recommended.cloud).toEqual(first.recommended.cloud);
    expect(second.cue).toBe(first.cue);
    expect(first.recommended.shots).toBe(SHOTS_PER_CANDIDATE);
  });
});

describe("wind bearing rotation on angled aim lines", () => {
  it("decomposes wind on the candidate aim bearing, not the hole axis", () => {
    const axis = 0;
    const target = { x: 40, y: 180 };
    const aim = aimBearingDeg(axis, target);
    expect(aim).toBeGreaterThan(10);
    expect(aim).toBeLessThan(20);

    const wind = { speedKmh: 18, directionFromDeg: 0 };
    const onAxis = decomposeWind(wind, axis);
    const onAim = decomposeWind(wind, aim);
    expect(onAxis.crosswindFromRightMs).toBeCloseTo(0, 8);
    expect(Math.abs(onAim.crosswindFromRightMs)).toBeGreaterThan(0.4);
    expect(onAim.headwindMs).toBeLessThan(onAxis.headwindMs);

    const input = syntheticHazardHole({
      axisBearingDeg: axis,
      wind,
      water: [],
      woods: [],
    });
    const candidate = generateCandidates(input).find(
      (item) => item.club.id === "dr" && item.aim.kind === "right-edge",
    );
    expect(candidate).toBeTruthy();
    if (!candidate) return;
    expect(candidate.aim.bearingDeg).not.toBeCloseTo(axis, 1);

    const axisLanding = aimFrameToHole(210, 0, { x: 0, y: 210 });
    const aimed = meanLandingForCandidate(input, candidate);
    expect(aimed.adjusted.x).not.toBeCloseTo(axisLanding.x, 1);
    expect(aimed.adjusted.y).toBeLessThan(effectiveCarryM(candidate.club));
  });
});

describe("strategy dial on a synthetic hazard hole", () => {
  it("makes safe avoid water and woods better than aggressive", () => {
    clearOptimizerCache();
    const hole = syntheticHazardHole({ shotsPerCandidate: 900 });
    const safe = optimizeHole({ ...hole, strategy: "safe" });
    const aggressive = optimizeHole({ ...hole, strategy: "aggressive" });
    const safeHazard =
      safe.recommended.surfaces.water + safe.recommended.surfaces.wood;
    const aggressiveHazard =
      aggressive.recommended.surfaces.water + aggressive.recommended.surfaces.wood;
    expect(safeHazard).toBeLessThanOrEqual(aggressiveHazard + 1e-9);
    expect(safe.recommended.blowupRate).toBeLessThanOrEqual(
      aggressive.recommended.blowupRate + 0.02,
    );
    expect(safe.cue.startsWith("H99:")).toBe(true);
  });
});

describe("Queens Park 18-hole optimizer integration", () => {
  it("returns finite ranked plays for every hole in reasonable time", () => {
    clearOptimizerCache();
    const clubs = cloneDefaultBag().clubs;
    const wind = { speedKmh: 18, directionFromDeg: 200 };
    const started = Date.now();
    const plans = compileCourse(
      pack.holes.map((hole) =>
        holeToOptimizeInput(hole, clubs, wind, "balanced", null),
      ),
    );
    const elapsed = Date.now() - started;
    expect(plans).toHaveLength(18);
    expect(elapsed).toBeLessThan(12_000);

    for (const plan of plans) {
      expect(Number.isFinite(plan.recommended.expectedScore)).toBe(true);
      expect(plan.recommended.expectedScore).toBeGreaterThan(2);
      expect(plan.recommended.expectedScore).toBeLessThan(9);
      expect(plan.recommended.blowupRate).toBeGreaterThanOrEqual(0);
      expect(plan.recommended.blowupRate).toBeLessThanOrEqual(1);
      expect(plan.alternatives.length).toBeGreaterThan(0);
      expect(plan.ranked.length).toBeGreaterThanOrEqual(2);
      expect(plan.cue.length).toBeGreaterThan(6);
      expect(effectiveCarryM(plan.recommended.candidate.club)).toBeGreaterThan(50);
      expect(plan.recommended.cloud.length).toBeGreaterThan(100);
      const hole = pack.holes.find((item) => item.ref === plan.holeRef);
      expect(hole).toBeTruthy();
      if (!hole) continue;
      if (hole.lengthMetres < 220) {
        expect(plan.par.par).toBe(3);
        expect(effectiveCarryM(plan.recommended.candidate.club)).toBeGreaterThan(
          hole.lengthMetres - 40,
        );
      }
    }

    const h1 = plans.find((plan) => plan.holeRef === 1);
    const h4 = plans.find((plan) => plan.holeRef === 4);
    const h15 = plans.find((plan) => plan.holeRef === 15);
    expect(h1?.cue).toMatch(/^H1:/);
    expect(h4?.cue).toMatch(/^H4:/);
    expect(h15?.cue).toMatch(/^H15:/);
  });
});
