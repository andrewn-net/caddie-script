import { describe, expect, it } from "vitest";
import {
  convertDistance,
  formatDistance,
  metresToYards,
  yardsToMetres,
} from "../src/lib/units";

describe("distance units", () => {
  it("converts metres and yards with the international yard", () => {
    expect(yardsToMetres(1)).toBeCloseTo(0.9144, 10);
    expect(metresToYards(0.9144)).toBeCloseTo(1, 10);
    expect(metresToYards(100)).toBeCloseTo(109.3613298, 6);
    expect(convertDistance(4427, "metres")).toBe(4427);
    expect(convertDistance(4427, "yards")).toBeCloseTo(4841.426, 2);
  });

  it("formats rounded distances", () => {
    expect(formatDistance(429.6, "metres")).toBe("430 m");
    expect(formatDistance(429.6, "yards")).toBe("470 yd");
  });
});
