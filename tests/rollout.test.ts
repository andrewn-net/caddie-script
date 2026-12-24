import { describe, expect, it } from "vitest";
import {
  cloneDefaultBag,
  clubDistanceWarning,
  effectiveCarryM,
  effectiveTotalM,
  estimateCarryFromTotal,
  estimateTotalFromCarry,
  migrateBag,
  setClubCarry,
  setClubTotal,
  type Club,
} from "../src/lib/bag";
import {
  clearOptimizerCache,
  holeToOptimizeInput,
  optimizeHole,
} from "../src/lib/optimizer";
import { courseFromUnknown } from "../src/lib/courseIo";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function driver(overrides: Partial<Club> = {}): Club {
  return {
    ...cloneDefaultBag().clubs[0],
    ...overrides,
  };
}

describe("carry / total rollout estimation", () => {
  it("estimates total from carry-only using the driver 10% ratio", () => {
    const club = driver({ carryM: 200, totalM: null });
    expect(effectiveCarryM(club)).toBe(200);
    expect(effectiveTotalM(club)).toBeCloseTo(220, 8);
  });

  it("estimates carry from total-only and stays inverse-consistent", () => {
    const club = driver({ carryM: null, totalM: 220 });
    expect(effectiveTotalM(club)).toBe(220);
    expect(effectiveCarryM(club)).toBeCloseTo(200, 8);
    const roundTrip = estimateCarryFromTotal(
      estimateTotalFromCarry(200, club),
      club,
    );
    expect(roundTrip).toBeCloseTo(200, 8);
  });

  it("keeps both user-entered values as overrides", () => {
    const club = driver({ carryM: 205, totalM: 240 });
    expect(effectiveCarryM(club)).toBe(205);
    expect(effectiveTotalM(club)).toBe(240);
  });

  it("reverts a cleared field to auto-estimate from the other", () => {
    const both = driver({ carryM: 200, totalM: 230 });
    const clearedCarry = setClubCarry(both, null);
    expect(clearedCarry.carryM).toBeNull();
    expect(effectiveCarryM(clearedCarry)).toBeCloseTo(230 / 1.1, 8);

    const clearedTotal = setClubTotal(both, null);
    expect(clearedTotal.totalM).toBeNull();
    expect(effectiveTotalM(clearedTotal)).toBeCloseTo(220, 8);
  });

  it("never leaves a club with both carry and total empty", () => {
    const carryOnly = driver({ carryM: 200, totalM: null });
    const stillValid = setClubCarry(carryOnly, null);
    expect(stillValid.carryM ?? stillValid.totalM).not.toBeNull();
    expect(effectiveCarryM(stillValid)).toBeGreaterThan(0);
  });

  it("migrates a Day 2 localStorage bag by treating carryMetres as entered carry", () => {
    const migrated = migrateBag({
      clubs: [
        {
          id: "dr",
          name: "Driver",
          shortLabel: "Dr",
          carryMetres: 210,
          longitudinalSdMetres: 12,
          lateralSdMetres: 18,
          biasMetres: 4,
        },
      ],
    });
    expect(migrated?.clubs[0].carryM).toBe(210);
    expect(migrated?.clubs[0].totalM).toBeNull();
    expect(effectiveTotalM(migrated!.clubs[0])).toBeCloseTo(231, 8);
  });

  it("warns when entered total is shorter than carry without mutating", () => {
    const club = driver({ carryM: 210, totalM: 200 });
    expect(clubDistanceWarning(club)).toMatch(/Total is shorter than carry/);
    expect(club.carryM).toBe(210);
    expect(club.totalM).toBe(200);
    expect(effectiveCarryM(club)).toBe(210);
    expect(effectiveTotalM(club)).toBe(200);
  });
});

describe("optimizer uses effective carry from total-only clubs", () => {
  it("matches a carry-entered bag when only totals are provided", () => {
    const pack = courseFromUnknown(
      JSON.parse(
        readFileSync(
          resolve(
            dirname(fileURLToPath(import.meta.url)),
            "../src/data/queens-park-pack.json",
          ),
          "utf8",
        ),
      ),
    );
    const hole = pack.holes.find((item) => item.ref === 3) ?? pack.holes[0];
    const carryBag = cloneDefaultBag().clubs;
    const totalOnly = carryBag.map((club) => ({
      ...club,
      carryM: null,
      totalM: estimateTotalFromCarry(club.carryM ?? 0, club),
    }));

    clearOptimizerCache();
    const fromCarry = optimizeHole(
      holeToOptimizeInput(hole, carryBag, null, "balanced", 3),
    );
    clearOptimizerCache();
    const fromTotal = optimizeHole(
      holeToOptimizeInput(hole, totalOnly, null, "balanced", 3),
    );

    expect(fromTotal.recommended.candidate.club.id).toBe(
      fromCarry.recommended.candidate.club.id,
    );
    expect(fromTotal.recommended.expectedScore).toBeCloseTo(
      fromCarry.recommended.expectedScore,
      8,
    );
    expect(effectiveCarryM(totalOnly[0])).toBeCloseTo(
      effectiveCarryM(carryBag[0]),
      8,
    );
  });
});
