import { describe, expect, it } from "vitest";
import {
  cloneDefaultBag,
  createSeededRng,
  dispersionEllipse,
  effectiveCarryM,
  sampleShot,
  sampleShots,
} from "../src/lib/bag";

describe("bag dispersion helpers", () => {
  const driver = cloneDefaultBag().clubs[0];

  it("ships an editable starter bag with short labels", () => {
    const bag = cloneDefaultBag();
    expect(bag.clubs.length).toBeGreaterThanOrEqual(10);
    expect(bag.clubs.map((club) => club.shortLabel)).toEqual(
      expect.arrayContaining(["Dr", "3W", "5i", "PW"]),
    );
    expect(effectiveCarryM(driver)).toBeGreaterThan(180);
  });

  it("builds 1-sigma and 2-sigma ellipses from club spreads", () => {
    const one = dispersionEllipse(driver, 1);
    const two = dispersionEllipse(driver, 2);
    expect(one.radiusXMetres).toBe(driver.lateralSdMetres);
    expect(one.radiusYMetres).toBe(driver.longitudinalSdMetres);
    expect(two.radiusXMetres).toBe(driver.lateralSdMetres * 2);
    expect(two.radiusYMetres).toBe(driver.longitudinalSdMetres * 2);
  });

  it("repeats the same seeded Gaussian shot sequence", () => {
    const first = sampleShots(driver, 5, createSeededRng(42));
    const second = sampleShots(driver, 5, createSeededRng(42));
    const other = sampleShot(driver, createSeededRng(7));
    expect(second).toEqual(first);
    expect(other).not.toEqual(first[0]);
  });

  it("centres a large seeded sample near carry and bias", () => {
    const shots = sampleShots(driver, 4000, createSeededRng(2026));
    const meanX =
      shots.reduce((sum, shot) => sum + shot.xMetres, 0) / shots.length;
    const meanY =
      shots.reduce((sum, shot) => sum + shot.yMetres, 0) / shots.length;
    expect(meanX).toBeCloseTo(driver.biasMetres, 0);
    expect(meanY).toBeCloseTo(effectiveCarryM(driver), 0);
  });
});
