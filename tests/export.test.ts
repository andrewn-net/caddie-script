import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  cloneDefaultBag,
  clubDistanceWarning,
  type Club,
} from "../src/lib/bag";
import { courseFromUnknown } from "../src/lib/courseIo";
import {
  clubDistanceDisplay,
  formatClubDistanceLine,
  formatWatchCueExport,
  formatWatchCueHeader,
  formatWatchCueLine,
  WATCH_CUE_MAX_LINE_LENGTH,
  buildPocketCard,
  OSM_ATTRIBUTION,
  OPEN_METEO_ATTRIBUTION,
} from "../src/lib/export";
import {
  clearOptimizerCache,
  compileCourse,
  holeToOptimizeInput,
} from "../src/lib/optimizer";

const pack = courseFromUnknown(
  JSON.parse(
    readFileSync(
      resolve(dirname(fileURLToPath(import.meta.url)), "../src/data/queens-park-pack.json"),
      "utf8",
    ),
  ),
);

const wind = { speedKmh: 16, directionFromDeg: 180 };
const clubs = cloneDefaultBag().clubs;

function compile(strategy: "safe" | "balanced" | "aggressive" = "balanced") {
  clearOptimizerCache();
  return compileCourse(
    pack.holes.map((hole) =>
      holeToOptimizeInput(hole, clubs, wind, strategy, null),
    ),
  );
}

function driver(overrides: Partial<Club> = {}): Club {
  return { ...cloneDefaultBag().clubs[0], ...overrides };
}

describe("carry / total display formatting", () => {
  it("labels a carry-only driver as total est. with compact summary", () => {
    const club = driver({ carryM: 210, totalM: null });
    const metres = clubDistanceDisplay(club, "metres");
    expect(metres.badge).toBe("total est.");
    expect(metres.carryEstimated).toBe(false);
    expect(metres.totalEstimated).toBe(true);
    expect(metres.summary).toBe("210 carry · 231 est.");
    expect(formatClubDistanceLine(club, "metres")).toBe("210 carry · 231 est. m");

    const yards = clubDistanceDisplay(club, "yards");
    expect(yards.carryValue).toBe(230);
    expect(yards.totalValue).toBe(253);
    expect(yards.summary).toContain("carry");
    expect(yards.unitSuffix).toBe("yd");
  });

  it("labels a total-only club as carry est.", () => {
    const club = driver({ carryM: null, totalM: 231 });
    const display = clubDistanceDisplay(club, "metres");
    expect(display.badge).toBe("carry est.");
    expect(display.carryEstimated).toBe(true);
    expect(display.totalEstimated).toBe(false);
    expect(display.summary).toMatch(/carry est\./);
    expect(display.summary).toMatch(/231 total/);
  });

  it("labels both entered values as override and keeps total < carry warning", () => {
    const club = driver({ carryM: 210, totalM: 200 });
    const display = clubDistanceDisplay(club, "metres");
    expect(display.badge).toBe("override");
    expect(display.warning).toMatch(/Total is shorter than carry/);
    expect(clubDistanceWarning(club)).toBe(display.warning);
    expect(display.carryMetres).toBe(210);
    expect(display.totalMetres).toBe(200);
    expect(display.summary).toBe("210 carry · 200 total");
  });
});

describe("18-hole Watch cue formatter", () => {
  it("emits a wind/strategy header and 18 compact lines in metres", () => {
    const plans = compile("balanced");
    const holes = pack.holes.map((hole) => ({
      ref: hole.ref,
      lengthMetres: hole.lengthMetres,
      plan: plans.find((item) => item.holeRef === hole.ref)!,
    }));
    const input = {
      courseName: pack.course.name,
      date: "2026-12-24",
      hour: 8,
      wind,
      strategy: "balanced" as const,
      unit: "metres" as const,
      holes,
    };
    const header = formatWatchCueHeader(input);
    expect(header).toContain(pack.course.name);
    expect(header).toContain("2026-12-24 08:00");
    expect(header).toContain("Wind 16 S");
    expect(header).toContain("Balanced");
    expect(header).toContain("m");

    const text = formatWatchCueExport(input);
    const lines = text.split("\n");
    expect(lines).toHaveLength(19);
    expect(lines[0]).toBe(header);
    for (let i = 1; i <= 18; i += 1) {
      expect(lines[i]).toMatch(new RegExp(`^H${i} `));
      expect(lines[i]).toMatch(/\d+m$/);
      expect(lines[i].length).toBeLessThanOrEqual(WATCH_CUE_MAX_LINE_LENGTH);
    }
    expect(formatWatchCueLine(holes[0], "metres")).toMatch(/^H1 /);
  });

  it("respects yards, Safe strategy, and a calm wind header", () => {
    const plans = compile("safe");
    const holes = pack.holes.map((hole) => ({
      ref: hole.ref,
      lengthMetres: hole.lengthMetres,
      plan: plans.find((item) => item.holeRef === hole.ref)!,
    }));
    const text = formatWatchCueExport({
      courseName: pack.course.name,
      date: "2026-12-24",
      hour: 14,
      wind: null,
      strategy: "safe",
      unit: "yards",
      holes,
    });
    expect(text).toContain("Wind calm");
    expect(text).toContain("Safe");
    expect(text).toContain("yd");
    expect(text.split("\n")[1]).toMatch(/yd$/);
    expect(text).not.toMatch(/\d+m$/m);
  });
});

describe("print pocket card view-model", () => {
  it("builds all 18 holes with inferred vs user par, plays-like, hazards, and attributions", () => {
    const plans = compile("aggressive");
    const card = buildPocketCard({
      pack,
      plans,
      clubs,
      wind,
      strategy: "aggressive",
      unit: "metres",
      date: "2026-12-24",
      hour: 8,
      scorecard: {
        "1": { par: 4, strokeIndex: 7 },
      },
    });

    expect(card.holes).toHaveLength(18);
    expect(card.leftColumn).toHaveLength(9);
    expect(card.rightColumn).toHaveLength(9);
    expect(card.strategyLabel).toBe("Aggressive");
    expect(card.windLabel).toBe("16 S");
    expect(card.attributions).toEqual([OSM_ATTRIBUTION, OPEN_METEO_ATTRIBUTION]);
    expect(card.attributions[0]).toMatch(/OpenStreetMap/);
    expect(card.attributions[0]).toMatch(/ODbL/);
    expect(card.attributions[1]).toMatch(/Open-Meteo/);
    expect(card.attributions[1]).toMatch(/CC BY 4.0/);

    const h1 = card.holes[0];
    expect(h1.ref).toBe(1);
    expect(h1.parSource).toBe("user");
    expect(h1.parLabel).toBe("4");
    expect(h1.distLabel).toMatch(/ m$/);
    expect(h1.playsLikeLabel).toMatch(/ m$/);
    expect(h1.clubAim).toMatch(/·/);
    expect(h1.missHazard.length).toBeGreaterThan(0);
    expect(h1.watchCue).toMatch(/^H1 /);

    const inferred = card.holes.find((row) => row.parSource === "inferred");
    expect(inferred).toBeTruthy();
    expect(inferred?.parLabel).toMatch(/\*$/);

    const yards = buildPocketCard({
      pack,
      plans,
      clubs,
      wind,
      strategy: "aggressive",
      unit: "yards",
      date: "2026-12-24",
      hour: 8,
      scorecard: {},
    });
    expect(yards.holes[0].distLabel).toMatch(/ yd$/);
    expect(yards.unitLabel).toBe("yards");
  });
});
