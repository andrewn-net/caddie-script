import { projectHoleToLocalMetres } from "./project";
import type {
  CoursePack,
  GeoJsonFeatureCollection,
  HolePack,
  LonLat,
} from "./types";
import { COURSE_PACK_KIND, COURSE_PACK_SCHEMA_VERSION } from "./types";

export function isCoursePack(value: unknown): value is CoursePack {
  if (typeof value !== "object" || value === null) return false;
  const pack = value as Partial<CoursePack>;
  return (
    pack.kind === COURSE_PACK_KIND &&
    pack.schemaVersion === COURSE_PACK_SCHEMA_VERSION &&
    Array.isArray(pack.holes)
  );
}

export function hydrateHoleLocalFrame(hole: HolePack): HolePack {
  return {
    ...hole,
    local: projectHoleToLocalMetres({
      tee: hole.tee,
      target: hole.greenTarget,
      pin: hole.pin,
      centerline: hole.centerline,
      green: hole.green?.ring ?? null,
      fairways: hole.fairways.map((feature) => feature.ring),
      bunkers: hole.bunkers.map((feature) => feature.ring),
      tees: hole.tees.map((tee) => ({ point: tee.point, ring: tee.ring })),
      water: hole.water.map((feature) => feature.ring),
      woods: hole.woods.map((feature) => feature.ring),
      trees: hole.trees.map((tree) => tree.position),
    }),
  };
}

export function hydrateCoursePack(pack: CoursePack): CoursePack {
  return {
    ...pack,
    holes: pack.holes.map((hole) =>
      hole.local?.centerline ? hole : hydrateHoleLocalFrame(hole),
    ),
  };
}

function roundCoord(value: number): number {
  return Number(value.toFixed(7));
}

function roundPoint(point: { lat: number; lon: number }) {
  return { lat: roundCoord(point.lat), lon: roundCoord(point.lon) };
}

/** Persist a compact pack: local metre frames are recomputed on load. */
export function serializeCoursePack(pack: CoursePack): string {
  const compact = {
    ...pack,
    holes: pack.holes.map((hole) => {
      const persisted = { ...hole };
      delete (persisted as { local?: HolePack["local"] }).local;
      return {
        ...persisted,
        lengthMetres: Number(hole.lengthMetres.toFixed(2)),
        centerline: hole.centerline.map(roundPoint),
        tee: roundPoint(hole.tee),
        greenTarget: roundPoint(hole.greenTarget),
        pin: hole.pin ? roundPoint(hole.pin) : null,
      };
    }),
  };
  return `${JSON.stringify(compact)}\n`;
}

export function parseCoursePackJson(text: string): CoursePack {
  const value: unknown = JSON.parse(text);
  if (!isCoursePack(value)) {
    throw new Error("JSON is not a Caddie Script course pack");
  }
  return hydrateCoursePack(value);
}

function coord(point: LonLat): [number, number] {
  return [point.lon, point.lat];
}

function polygonCoords(ring: LonLat[]): [number, number][][] {
  return [ring.map(coord)];
}

export function coursePackToGeoJson(pack: CoursePack): GeoJsonFeatureCollection {
  const features: GeoJsonFeatureCollection["features"] = [];

  for (const hole of pack.holes) {
    features.push({
      type: "Feature",
      properties: {
        kind: "hole",
        ref: hole.ref,
        osmWayId: hole.osmWayId,
        lengthMetres: Number(hole.lengthMetres.toFixed(2)),
        par: hole.par,
      },
      geometry: {
        type: "LineString",
        coordinates: hole.centerline.map(coord),
      },
    });
    pushHoleAreas(features, hole);
  }

  for (const water of pack.water) {
    features.push({
      type: "Feature",
      properties: { kind: "water", id: water.id, name: water.name ?? null },
      geometry: { type: "Polygon", coordinates: polygonCoords(water.ring) },
    });
  }

  return { type: "FeatureCollection", features };
}

function pushHoleAreas(
  features: GeoJsonFeatureCollection["features"],
  hole: HolePack,
): void {
  if (hole.green) {
    features.push({
      type: "Feature",
      properties: { kind: "green", ref: hole.ref, id: hole.green.id },
      geometry: { type: "Polygon", coordinates: polygonCoords(hole.green.ring) },
    });
  }
  if (hole.pin) {
    features.push({
      type: "Feature",
      properties: { kind: "pin", ref: hole.ref },
      geometry: { type: "Point", coordinates: coord(hole.pin) },
    });
  }
  for (const fairway of hole.fairways) {
    features.push({
      type: "Feature",
      properties: { kind: "fairway", ref: hole.ref, id: fairway.id },
      geometry: { type: "Polygon", coordinates: polygonCoords(fairway.ring) },
    });
  }
  for (const bunker of hole.bunkers) {
    features.push({
      type: "Feature",
      properties: { kind: "bunker", ref: hole.ref, id: bunker.id },
      geometry: { type: "Polygon", coordinates: polygonCoords(bunker.ring) },
    });
  }
}

export function downloadTextFile(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
