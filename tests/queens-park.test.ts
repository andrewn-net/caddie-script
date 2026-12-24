import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { clipRingToBBox } from "../src/lib/osm/clip";
import { parseBBoxString, ringExtendsOutside } from "../src/lib/osm/geometry";
import { parseOsmCourse, totalHoleLengthMetres } from "../src/lib/osm/parse";
import { coursePackToGeoJson, isCoursePack } from "../src/lib/osm/pack";
import { metresToYards } from "../src/lib/units";

const fixturePath = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../fixtures/queens-park-osm.json",
);
const snapshot = JSON.parse(readFileSync(fixturePath, "utf8")) as unknown;
const pack = parseOsmCourse(snapshot);

describe("Queens Park OSM parser", () => {
  it("parses 18 unique holes and keeps the long Hole 15 polyline", () => {
    expect(pack.holes).toHaveLength(18);
    expect(pack.holes.map((hole) => hole.ref)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18,
    ]);
    const hole15 = pack.holes.find((hole) => hole.ref === 15);
    expect(hole15?.osmWayId).toBe(988017971);
    expect(hole15?.lengthMetres).toBeGreaterThan(420);
    expect(hole15?.lengthMetres).toBeLessThan(440);
    expect(hole15?.centerline.length).toBe(4);
    expect(pack.notes.some((note) => note.includes("way/1207059116"))).toBe(true);
  });

  it("derives about 4,427 m of geometry with no OSM scorecard tags", () => {
    const total = totalHoleLengthMetres(pack);
    expect(total).toBeGreaterThan(4400);
    expect(total).toBeLessThan(4450);
    expect(Math.round(total)).toBe(4427);
    expect(pack.holes.every((hole) => hole.par == null)).toBe(true);
    expect(pack.holes.every((hole) => hole.strokeIndex == null)).toBe(true);
    expect(pack.holes.every((hole) => hole.distTag == null)).toBe(true);
  });

  it("spatially matches greens, pins, fairways, bunkers, and tees", () => {
    expect(pack.holes.every((hole) => hole.green != null)).toBe(true);
    expect(pack.holes.every((hole) => hole.pin != null)).toBe(true);
    expect(pack.holes.every((hole) => hole.tees.length >= 1)).toBe(true);
    expect(pack.holes.reduce((sum, hole) => sum + hole.fairways.length, 0)).toBe(20);
    expect(pack.holes.reduce((sum, hole) => sum + hole.bunkers.length, 0)).toBe(15);
    expect(pack.unassigned.greens.map((green) => green.osmId)).toEqual([988017946]);
    expect(pack.holes.find((hole) => hole.ref === 6)?.fairways.length).toBe(2);
    expect(pack.holes.find((hole) => hole.ref === 15)?.fairways.length).toBe(2);
    expect(pack.trees).toHaveLength(76);
    expect(pack.holes.some((hole) => hole.trees.length > 0)).toBe(true);
    expect(pack.holes.some((hole) => hole.woods.length > 0)).toBe(true);
    const hole4 = pack.holes.find((hole) => hole.ref === 4);
    expect(hole4?.water.length).toBeGreaterThan(0);
    const hole4WaterYs = hole4?.local.water.flat().map((point) => point.y) ?? [];
    const hole4Span = Math.max(...hole4WaterYs) - Math.min(...hole4WaterYs);
    expect(hole4Span).toBeLessThan((hole4?.lengthMetres ?? 0) + 160);
  });

  it("includes natural=water and clips oversized polygons to the padded bbox", () => {
    expect(pack.water.length).toBeGreaterThan(0);
    expect(pack.water.every((feature) => feature.kind === "water")).toBe(true);
    const padded = pack.course.paddedBbox;
    for (const feature of pack.water) {
      expect(ringExtendsOutside(padded, feature.ring)).toBe(false);
    }
    const raw = snapshot as {
      features: { elements: Array<{ id: number; geometry?: Array<{ lat: number; lon: number }> }> };
    };
    const huge = raw.features.elements.find((el) => el.id === 69029495);
    expect(huge?.geometry?.length).toBeGreaterThan(200);
    const rawRing = (huge?.geometry ?? []).map((point) => ({
      lat: point.lat,
      lon: point.lon,
    }));
    expect(ringExtendsOutside(padded, rawRing)).toBe(true);
    const clipped = clipRingToBBox(rawRing, padded);
    if (clipped) {
      expect(ringExtendsOutside(padded, clipped)).toBe(false);
    }
    const keptHuge = pack.water.find((feature) => feature.osmId === 69029495);
    if (keptHuge) {
      expect(ringExtendsOutside(padded, keptHuge.ring)).toBe(false);
    }
  });

  it("projects each hole into a tee-to-green metre frame", () => {
    for (const hole of pack.holes) {
      expect(hole.local.tee).toEqual({ x: 0, y: 0 });
      const last = hole.local.centerline[hole.local.centerline.length - 1];
      expect(last.y).toBeGreaterThan(hole.lengthMetres * 0.9);
      expect(Math.abs(last.x)).toBeLessThan(8);
      expect(hole.local.green?.length).toBeGreaterThan(3);
    }
  });

  it("exports a course pack and GeoJSON suitable for local caching", () => {
    expect(isCoursePack(pack)).toBe(true);
    const geojson = coursePackToGeoJson(pack);
    expect(geojson.type).toBe("FeatureCollection");
    expect(geojson.features.some((feature) => feature.properties.kind === "hole")).toBe(
      true,
    );
    expect(metresToYards(pack.holes[0].lengthMetres)).toBeGreaterThan(
      pack.holes[0].lengthMetres,
    );
  });

  it("accepts the Day 0 snapshot bbox", () => {
    expect(parseBBoxString(pack.course.bbox.south + "," + pack.course.bbox.west + "," + pack.course.bbox.north + "," + pack.course.bbox.east)).toEqual(
      pack.course.bbox,
    );
    expect(pack.course.name).toBe("Queens Park Golf Course");
    expect(pack.course.osm).toEqual({ type: "way", id: 291588378 });
  });
});
