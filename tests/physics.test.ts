import { describe, expect, it } from "vitest";
import {
  adjustCarryForWind,
  carryDeltaMetres,
  crosswindDriftMetres,
  decomposeWind,
  playsLikeMetres,
} from "../src/lib/physics";

const breeze = { speedKmh: 18, directionFromDeg: 0 };

describe("wind bearing decomposition", () => {
  it("treats wind FROM the shot heading as a pure headwind", () => {
    const north = decomposeWind({ speedKmh: 18, directionFromDeg: 0 }, 0);
    expect(north.headwindMs).toBeGreaterThan(0);
    expect(north.crosswindFromRightMs).toBeCloseTo(0, 10);

    const east = decomposeWind({ speedKmh: 18, directionFromDeg: 90 }, 90);
    expect(east.headwindMs).toBeGreaterThan(0);
    expect(east.crosswindFromRightMs).toBeCloseTo(0, 10);

    const south = decomposeWind({ speedKmh: 18, directionFromDeg: 180 }, 180);
    expect(south.headwindMs).toBeGreaterThan(0);
    expect(south.crosswindFromRightMs).toBeCloseTo(0, 10);

    const west = decomposeWind({ speedKmh: 18, directionFromDeg: 270 }, 270);
    expect(west.headwindMs).toBeGreaterThan(0);
    expect(west.crosswindFromRightMs).toBeCloseTo(0, 10);
  });

  it("treats wind FROM behind the shot as a pure tailwind", () => {
    const northShot = decomposeWind({ speedKmh: 18, directionFromDeg: 180 }, 0);
    expect(northShot.headwindMs).toBeLessThan(0);
    expect(northShot.crosswindFromRightMs).toBeCloseTo(0, 10);

    const eastShot = decomposeWind({ speedKmh: 18, directionFromDeg: 270 }, 90);
    expect(eastShot.headwindMs).toBeLessThan(0);
    expect(eastShot.crosswindFromRightMs).toBeCloseTo(0, 10);
  });

  it("signs crosswind from the golfer's right and left", () => {
    // Shot north, wind from east = from the right → R→L
    const fromRight = decomposeWind({ speedKmh: 18, directionFromDeg: 90 }, 0);
    expect(fromRight.headwindMs).toBeCloseTo(0, 10);
    expect(fromRight.crosswindFromRightMs).toBeGreaterThan(0);
    expect(crosswindDriftMetres(200, fromRight.crosswindFromRightMs)).toBeLessThan(0);

    // Shot north, wind from west = from the left → L→R
    const fromLeft = decomposeWind({ speedKmh: 18, directionFromDeg: 270 }, 0);
    expect(fromLeft.crosswindFromRightMs).toBeLessThan(0);
    expect(crosswindDriftMetres(200, fromLeft.crosswindFromRightMs)).toBeGreaterThan(0);

    // Shot east, wind from north = from the left
    const eastShot = decomposeWind({ speedKmh: 18, directionFromDeg: 0 }, 90);
    expect(eastShot.crosswindFromRightMs).toBeLessThan(0);
    expect(crosswindDriftMetres(180, eastShot.crosswindFromRightMs)).toBeGreaterThan(0);
  });
});

describe("carry delta and crosswind drift", () => {
  it("returns zeros in calm air", () => {
    const calm = adjustCarryForWind(200, { speedKmh: 0, directionFromDeg: 45 }, 10);
    expect(calm.carryDeltaMetres).toBe(0);
    expect(calm.driftMetres).toBe(0);
    expect(calm.adjustedCarryMetres).toBe(200);
    expect(playsLikeMetres(241, { speedKmh: 0, directionFromDeg: 90 }, 12)).toBe(241);
  });

  it("costs more carry into the wind than the same tailwind returns", () => {
    const head = carryDeltaMetres(210, 5);
    const tail = carryDeltaMetres(210, -5);
    expect(head).toBeLessThan(0);
    expect(tail).toBeGreaterThan(0);
    expect(Math.abs(head)).toBeGreaterThan(Math.abs(tail));
  });

  it("makes a hole play longer into the wind and shorter downwind", () => {
    const into = playsLikeMetres(240, { ...breeze, directionFromDeg: 0 }, 0);
    const down = playsLikeMetres(240, { ...breeze, directionFromDeg: 180 }, 0);
    expect(into).toBeGreaterThan(240);
    expect(down).toBeLessThan(240);
  });

  it("scales lateral drift with carry", () => {
    const short = Math.abs(crosswindDriftMetres(100, 5));
    const long = Math.abs(crosswindDriftMetres(200, 5));
    expect(long).toBeCloseTo(short * 2, 10);
  });
});
