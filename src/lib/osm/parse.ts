import { clipRingToBBox } from "./clip";
import {
  bboxContains,
  bboxFromPoints,
  closeRing,
  distPointToPolylineMetres,
  formatBBox,
  haversineMetres,
  holeViewBBox,
  nearestBy,
  padBBox,
  parseBBoxString,
  polylineLengthMetres,
  ringCentroid,
  ringExtendsOutside,
  ringNearPolyline,
} from "./geometry";
import { projectHoleToLocalMetres } from "./project";
import type {
  AreaFeature,
  BBox,
  CoursePack,
  HolePack,
  LonLat,
  OsmElement,
  OsmNode,
  OsmSnapshot,
  OsmTags,
  OsmWay,
  OverpassResponse,
  PointFeature,
  TeeFeature,
} from "./types";
import { COURSE_PACK_KIND, COURSE_PACK_SCHEMA_VERSION } from "./types";

const COURSE_PAD_METRES = 50;
const GREEN_MATCH_METRES = 40;
const PIN_MATCH_METRES = 20;
const TEE_MATCH_METRES = 30;
const FAIRWAY_MATCH_METRES = 40;
const BUNKER_MATCH_METRES = 35;
const WATER_NEAR_METRES = 70;
const WOOD_NEAR_METRES = 45;
const TREE_VIEW_PAD_METRES = 90;
const HOLE_CLIP_PAD_METRES = 45;

export interface ParseOptions {
  name?: string;
  bbox?: BBox;
  courseOsm?: { type: "way" | "relation" | "node"; id: number };
}

interface HoleCandidate {
  way: OsmWay;
  ref: number;
  centerline: LonLat[];
  lengthMetres: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asLonLat(value: unknown): LonLat | null {
  if (!isRecord(value)) return null;
  const lat = Number(value.lat);
  const lon = Number(value.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  return { lat, lon };
}

function wayGeometry(way: OsmWay): LonLat[] {
  if (!way.geometry) return [];
  return way.geometry
    .map((point) => asLonLat(point))
    .filter((point): point is LonLat => point !== null);
}

function golfTag(tags: OsmTags | undefined): string | undefined {
  return tags?.golf;
}

function parseOptionalNumber(value: string | undefined): number | null {
  if (value == null || value.trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function featureId(type: string, id: number): string {
  return `${type}/${id}`;
}

/** Accept raw Overpass JSON or the Day 0 `{ course, bbox, features }` snapshot. */
export function extractOverpassPayload(input: unknown): {
  overpass: OverpassResponse;
  snapshot?: OsmSnapshot;
} {
  if (!isRecord(input)) {
    throw new Error("OSM input must be a JSON object");
  }
  if (Array.isArray(input.elements)) {
    return { overpass: input as unknown as OverpassResponse };
  }
  if (isRecord(input.features) && Array.isArray(input.features.elements)) {
    return {
      overpass: input.features as unknown as OverpassResponse,
      snapshot: input as unknown as OsmSnapshot,
    };
  }
  throw new Error("OSM input is missing an Overpass elements array");
}

function collectNodes(elements: OsmElement[]): OsmNode[] {
  return elements.filter((el): el is OsmNode => el.type === "node");
}

function collectWays(elements: OsmElement[]): OsmWay[] {
  return elements.filter((el): el is OsmWay => el.type === "way");
}

function areaFromWay(way: OsmWay, kind: AreaFeature["kind"]): AreaFeature | null {
  const ring = wayGeometry(way);
  if (ring.length < 3) return null;
  return {
    id: featureId("way", way.id),
    osmType: "way",
    osmId: way.id,
    kind,
    name: way.tags?.name,
    ring: closeRing(ring),
  };
}

function clipArea(feature: AreaFeature, bbox: BBox): AreaFeature | null {
  if (!ringExtendsOutside(bbox, feature.ring)) return feature;
  const clipped = clipRingToBBox(feature.ring, bbox);
  if (!clipped) return null;
  return { ...feature, ring: clipped };
}

function dedupeHoles(ways: OsmWay[], notes: string[]): HoleCandidate[] {
  const byRef = new Map<number, HoleCandidate[]>();
  for (const way of ways) {
    if (golfTag(way.tags) !== "hole") continue;
    const ref = Number(way.tags?.ref);
    const centerline = wayGeometry(way);
    if (!Number.isInteger(ref) || ref < 1 || centerline.length < 2) {
      notes.push(`Skipped hole way/${way.id}: missing ref or polyline`);
      continue;
    }
    const candidate: HoleCandidate = {
      way,
      ref,
      centerline,
      lengthMetres: polylineLengthMetres(centerline),
    };
    const list = byRef.get(ref) ?? [];
    list.push(candidate);
    byRef.set(ref, list);
  }

  const kept: HoleCandidate[] = [];
  for (const [ref, group] of [...byRef.entries()].sort((a, b) => a[0] - b[0])) {
    group.sort((a, b) => b.lengthMetres - a.lengthMetres);
    const winner = group[0];
    kept.push(winner);
    for (const discarded of group.slice(1)) {
      notes.push(
        `Deduplicated hole ${ref}: kept way/${winner.way.id} (${winner.lengthMetres.toFixed(1)} m) over way/${discarded.way.id} (${discarded.lengthMetres.toFixed(1)} m)`,
      );
    }
  }
  return kept;
}

function takeNearest<T>(
  pool: T[],
  score: (item: T) => number,
  maxScore: number,
): T | null {
  const best = nearestBy(pool, score);
  if (!best || best.score > maxScore) return null;
  const index = pool.indexOf(best.item);
  if (index >= 0) pool.splice(index, 1);
  return best.item;
}

function inferCourseBBox(
  holes: HoleCandidate[],
  snapshot: OsmSnapshot | undefined,
  options: ParseOptions,
): BBox {
  if (options.bbox) return options.bbox;
  if (snapshot?.bbox) return parseBBoxString(snapshot.bbox);
  if (snapshot?.course?.bounds) {
    const bounds = snapshot.course.bounds;
    return padBBox(
      {
        south: bounds.minlat,
        west: bounds.minlon,
        north: bounds.maxlat,
        east: bounds.maxlon,
      },
      COURSE_PAD_METRES,
    );
  }
  const points = holes.flatMap((hole) => hole.centerline);
  if (points.length === 0) {
    throw new Error("Cannot infer a course bounding box without hole geometry");
  }
  return padBBox(bboxFromPoints(points), 120);
}

function inferCourseName(
  snapshot: OsmSnapshot | undefined,
  options: ParseOptions,
): string {
  return options.name ?? snapshot?.course?.tags?.name ?? "Untitled golf course";
}

function inferCourseOsm(
  snapshot: OsmSnapshot | undefined,
  options: ParseOptions,
): CoursePack["course"]["osm"] | undefined {
  if (options.courseOsm) return options.courseOsm;
  if (snapshot?.course?.id && snapshot.course.type) {
    const type = snapshot.course.type;
    if (type === "way" || type === "relation" || type === "node") {
      return { type, id: snapshot.course.id };
    }
  }
  return undefined;
}

function isBareTee(tags: OsmTags | undefined): boolean {
  if (!tags) return false;
  const keys = Object.keys(tags);
  return keys.length === 1 && tags.golf === "tee";
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "course"
  );
}

function assignAreasToNearestHole(
  holes: HolePack[],
  pool: AreaFeature[],
  maxMetres: number,
  key: "fairways" | "bunkers",
): void {
  const leftover: AreaFeature[] = [];
  for (const feature of pool) {
    const centroid = ringCentroid(feature.ring);
    let bestHole: HolePack | null = null;
    let bestDistance = Infinity;
    for (const hole of holes) {
      const distance = distPointToPolylineMetres(centroid, hole.centerline);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestHole = hole;
      }
    }
    if (bestHole && bestDistance <= maxMetres) {
      bestHole[key].push(feature);
    } else {
      leftover.push(feature);
    }
  }
  pool.length = 0;
  pool.push(...leftover);
}

function clipAreasToHoleView(
  features: AreaFeature[],
  hole: HolePack,
): AreaFeature[] {
  const viewPoints = [
    ...hole.centerline,
    ...(hole.green?.ring ?? []),
    ...hole.fairways.flatMap((feature) => feature.ring),
    ...hole.bunkers.flatMap((feature) => feature.ring),
  ];
  const viewBBox = holeViewBBox(viewPoints, HOLE_CLIP_PAD_METRES);
  const clipped: AreaFeature[] = [];
  for (const feature of features) {
    const ring = clipRingToBBox(feature.ring, viewBBox);
    if (!ring) continue;
    clipped.push({ ...feature, ring });
  }
  return clipped;
}

function refreshHoleLocalFrame(hole: HolePack): void {
  hole.local = projectHoleToLocalMetres({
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
  });
}

/**
 * Parse OpenStreetMap golf features (Key:golf) into a normalized course pack.
 * Handles missing scorecard tags, unlinked features, duplicate hole refs,
 * bare tees, and natural=water penalty areas.
 */
export function parseOsmCourse(
  input: unknown,
  options: ParseOptions = {},
): CoursePack {
  const { overpass, snapshot } = extractOverpassPayload(input);
  const notes: string[] = [];
  const nodes = collectNodes(overpass.elements);
  const ways = collectWays(overpass.elements);

  const holes = dedupeHoles(ways, notes);
  if (holes.length === 0) {
    throw new Error("No golf=hole ways with usable geometry were found");
  }

  const bbox = inferCourseBBox(holes, snapshot, options);
  const paddedBbox = padBBox(bbox, COURSE_PAD_METRES);
  const origin = ringCentroid(holes.flatMap((hole) => hole.centerline));

  const greens = ways
    .filter((way) => golfTag(way.tags) === "green")
    .map((way) => areaFromWay(way, "green"))
    .filter((feature): feature is AreaFeature => feature !== null);

  const fairways = ways
    .filter((way) => golfTag(way.tags) === "fairway")
    .map((way) => areaFromWay(way, "fairway"))
    .filter((feature): feature is AreaFeature => feature !== null);

  const bunkers = ways
    .filter((way) => golfTag(way.tags) === "bunker")
    .map((way) => areaFromWay(way, "bunker"))
    .filter((feature): feature is AreaFeature => feature !== null);

  const teeWays = ways
    .filter((way) => golfTag(way.tags) === "tee")
    .map((way) => areaFromWay(way, "tee"))
    .filter((feature): feature is AreaFeature => feature !== null);

  const teeNodes: PointFeature[] = nodes
    .filter((node) => golfTag(node.tags) === "tee")
    .map((node) => ({
      id: featureId("node", node.id),
      osmType: "node" as const,
      osmId: node.id,
      kind: "tee" as const,
      position: { lat: node.lat, lon: node.lon },
    }));

  const pins: PointFeature[] = nodes
    .filter((node) => golfTag(node.tags) === "pin")
    .map((node) => ({
      id: featureId("node", node.id),
      osmType: "node" as const,
      osmId: node.id,
      kind: "pin" as const,
      position: { lat: node.lat, lon: node.lon },
    }));

  const trees: PointFeature[] = nodes
    .filter((node) => node.tags?.natural === "tree")
    .map((node) => ({
      id: featureId("node", node.id),
      osmType: "node" as const,
      osmId: node.id,
      kind: "tree" as const,
      position: { lat: node.lat, lon: node.lon },
    }));

  const waterWays = ways.filter(
    (way) =>
      way.tags?.natural === "water" ||
      golfTag(way.tags) === "water_hazard" ||
      golfTag(way.tags) === "lateral_water_hazard",
  );
  const waterRaw = waterWays
    .map((way) => areaFromWay(way, "water"))
    .filter((feature): feature is AreaFeature => feature !== null);

  const woodsRaw = ways
    .filter((way) => way.tags?.natural === "wood" || way.tags?.landuse === "forest")
    .map((way) => areaFromWay(way, "wood"))
    .filter((feature): feature is AreaFeature => feature !== null);

  let clippedWaterCount = 0;
  const water: AreaFeature[] = [];
  for (const feature of waterRaw) {
    const extended = ringExtendsOutside(paddedBbox, feature.ring);
    const clipped = clipArea(feature, paddedBbox);
    if (!clipped) {
      notes.push(`Dropped water ${feature.id} after bbox clip`);
      continue;
    }
    if (extended) clippedWaterCount += 1;
    water.push(clipped);
  }
  if (clippedWaterCount > 0) {
    notes.push(
      `Clipped ${clippedWaterCount} water polygon(s) to the padded course bbox ${formatBBox(paddedBbox)}`,
    );
  }
  const hasGolfWater = ways.some(
    (way) =>
      golfTag(way.tags) === "water_hazard" ||
      golfTag(way.tags) === "lateral_water_hazard",
  );
  if (!hasGolfWater && waterRaw.length > 0) {
    notes.push(
      "No golf=water_hazard tags; natural=water polygons treated as penalty areas",
    );
  }

  let clippedWoodCount = 0;
  const woods: AreaFeature[] = [];
  for (const feature of woodsRaw) {
    const extended = ringExtendsOutside(paddedBbox, feature.ring);
    const clipped = clipArea(feature, paddedBbox);
    if (!clipped) continue;
    if (extended) clippedWoodCount += 1;
    woods.push(clipped);
  }
  if (clippedWoodCount > 0) {
    notes.push(`Clipped ${clippedWoodCount} wood polygon(s) to the padded course bbox`);
  }

  const remainingGreens = [...greens];
  const remainingPins = [...pins];
  const remainingTeeNodes = [...teeNodes];
  const remainingTeeWays = [...teeWays];
  const remainingFairways = [...fairways];
  const remainingBunkers = [...bunkers];

  const holePacks: HolePack[] = [];

  for (const hole of holes) {
    const teePoint = hole.centerline[0];
    const endPoint = hole.centerline[hole.centerline.length - 1];

    const green = takeNearest(
      remainingGreens,
      (feature) => haversineMetres(ringCentroid(feature.ring), endPoint),
      GREEN_MATCH_METRES,
    );

    const pinAnchor = green ? ringCentroid(green.ring) : endPoint;
    const pin = takeNearest(
      remainingPins,
      (feature) => haversineMetres(feature.position, pinAnchor),
      PIN_MATCH_METRES,
    );

    const teeNode = takeNearest(
      remainingTeeNodes,
      (feature) => haversineMetres(feature.position, teePoint),
      TEE_MATCH_METRES,
    );
    const teeWay = takeNearest(
      remainingTeeWays,
      (feature) => haversineMetres(ringCentroid(feature.ring), teePoint),
      TEE_MATCH_METRES,
    );

    const packHole: HolePack = {
      ref: hole.ref,
      osmWayId: hole.way.id,
      lengthMetres: hole.lengthMetres,
      par: parseOptionalNumber(hole.way.tags?.par),
      strokeIndex: parseOptionalNumber(hole.way.tags?.handicap),
      distTag: hole.way.tags?.dist ?? null,
      centerline: hole.centerline,
      tee: teeNode?.position ?? teePoint,
      greenTarget: pin?.position ?? endPoint,
      pin: pin?.position ?? null,
      green,
      fairways: [],
      bunkers: [],
      tees: [
        ...(teeNode
          ? [{ id: teeNode.id, osmId: teeNode.osmId, point: teeNode.position }]
          : []),
        ...(teeWay
          ? [{ id: teeWay.id, osmId: teeWay.osmId, ring: teeWay.ring }]
          : []),
      ],
      water: [],
      woods: [],
      trees: [],
      local: projectHoleToLocalMetres({
        tee: teeNode?.position ?? teePoint,
        target: pin?.position ?? endPoint,
        pin: pin?.position ?? null,
        centerline: hole.centerline,
        green: green?.ring ?? null,
        fairways: [],
        bunkers: [],
        tees: [],
        water: [],
        woods: [],
        trees: [],
      }),
    };
    holePacks.push(packHole);
  }

  assignAreasToNearestHole(
    holePacks,
    remainingFairways,
    FAIRWAY_MATCH_METRES,
    "fairways",
  );
  assignAreasToNearestHole(
    holePacks,
    remainingBunkers,
    BUNKER_MATCH_METRES,
    "bunkers",
  );

  for (const hole of holePacks) {
    hole.water = clipAreasToHoleView(
      water.filter((feature) =>
        ringNearPolyline(feature.ring, hole.centerline, WATER_NEAR_METRES),
      ),
      hole,
    ).filter((feature) =>
      ringNearPolyline(feature.ring, hole.centerline, 40),
    );
    hole.woods = clipAreasToHoleView(
      woods.filter((feature) =>
        ringNearPolyline(feature.ring, hole.centerline, WOOD_NEAR_METRES),
      ),
      hole,
    );
    const viewPoints = [
      ...hole.centerline,
      ...(hole.green?.ring ?? []),
      ...hole.fairways.flatMap((feature) => feature.ring),
    ];
    const viewBBox = holeViewBBox(viewPoints, TREE_VIEW_PAD_METRES);
    hole.trees = trees.filter((tree) => bboxContains(viewBBox, tree.position));
    refreshHoleLocalFrame(hole);
  }

  if (
    holePacks.every(
      (hole) => hole.par == null && hole.strokeIndex == null && hole.distTag == null,
    )
  ) {
    notes.push(
      "No par, handicap, or dist tags on holes; length is derived from tee-to-green geometry",
    );
  }

  const linkedGolfAreas = ways.filter((way) => {
    const golf = golfTag(way.tags);
    return golf === "fairway" || golf === "green" || golf === "bunker" || golf === "tee";
  });
  if (linkedGolfAreas.every((way) => !way.tags?.ref && !way.tags?.hole)) {
    notes.push(
      "Fairways, greens, bunkers, and tees have no ref/hole tags; features were spatially associated",
    );
  }

  const teeElements = [
    ...nodes.filter((node) => golfTag(node.tags) === "tee"),
    ...ways.filter((way) => golfTag(way.tags) === "tee"),
  ];
  if (teeElements.length > 0 && teeElements.every((el) => isBareTee(el.tags))) {
    notes.push("All tee tags are bare golf=tee with no colour or name");
  }

  const unassignedTees: TeeFeature[] = [
    ...remainingTeeNodes.map((node) => ({
      id: node.id,
      osmId: node.osmId,
      point: node.position,
    })),
    ...remainingTeeWays.map((way) => ({
      id: way.id,
      osmId: way.osmId,
      ring: way.ring,
    })),
  ];

  if (remainingGreens.length > 0) {
    notes.push(
      `Left ${remainingGreens.length} green(s) unassigned (practice or unmatched): ${remainingGreens
        .map((green) => green.id)
        .join(", ")}`,
    );
  }

  const courseOsm = inferCourseOsm(snapshot, options);
  const name = inferCourseName(snapshot, options);
  const courseId = courseOsm
    ? `osm-${courseOsm.type}-${courseOsm.id}`
    : slugify(name);

  return {
    schemaVersion: COURSE_PACK_SCHEMA_VERSION,
    kind: COURSE_PACK_KIND,
    course: {
      id: courseId,
      name,
      osm: courseOsm,
      bbox,
      paddedBbox,
      origin,
    },
    source: {
      provider: "openstreetmap",
      license: "ODbL-1.0",
      capturedAt: overpass.osm3s?.timestamp_osm_base,
      overpassGenerator: overpass.generator,
      snapshotBbox: snapshot?.bbox,
    },
    holes: holePacks,
    unassigned: {
      greens: remainingGreens,
      tees: unassignedTees,
      fairways: remainingFairways,
      bunkers: remainingBunkers,
      pins: remainingPins,
    },
    water,
    woods,
    trees,
    notes,
  };
}

export function totalHoleLengthMetres(pack: CoursePack): number {
  return pack.holes.reduce((sum, hole) => sum + hole.lengthMetres, 0);
}
