import type { HoleLocalFrame, MetrePoint } from "../osm/types";
import type { SurfaceLie } from "./types";

export interface RingIndex {
  ring: MetrePoint[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface SurfaceIndex {
  water: RingIndex[];
  green: RingIndex[];
  bunkers: RingIndex[];
  fairways: RingIndex[];
  woods: RingIndex[];
  trees: MetrePoint[];
}

/** Landing within this radius of a mapped tree is treated as a wood lie. */
export const TREE_WOOD_RADIUS_METRES = 3.5;

function openRing(ring: MetrePoint[]): MetrePoint[] {
  if (ring.length > 1) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first.x === last.x && first.y === last.y) return ring.slice(0, -1);
  }
  return ring;
}

export function indexRing(ring: MetrePoint[]): RingIndex | null {
  const pts = openRing(ring);
  if (pts.length < 3) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const point of pts) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  return { ring: pts, minX, maxX, minY, maxY };
}

function indexRings(rings: MetrePoint[][]): RingIndex[] {
  const indexed: RingIndex[] = [];
  for (const ring of rings) {
    const item = indexRing(ring);
    if (item) indexed.push(item);
  }
  return indexed;
}

export function buildSurfaceIndex(local: {
  green: MetrePoint[] | null;
  fairways: MetrePoint[][];
  bunkers: MetrePoint[][];
  water: MetrePoint[][];
  woods: MetrePoint[][];
  trees: MetrePoint[];
}): SurfaceIndex {
  return {
    water: indexRings(local.water),
    green: local.green ? indexRings([local.green]) : [],
    bunkers: indexRings(local.bunkers),
    fairways: indexRings(local.fairways),
    woods: indexRings(local.woods),
    trees: local.trees,
  };
}

export function buildSurfaceIndexFromHole(local: HoleLocalFrame): SurfaceIndex {
  return buildSurfaceIndex(local);
}

/** Even-odd ray cast in local hole metres. */
export function pointInMetreRing(point: MetrePoint, ring: MetrePoint[]): boolean {
  const pts = openRing(ring);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
    const pi = pts[i];
    const pj = pts[j];
    const intersect =
      pi.y > point.y !== pj.y > point.y &&
      point.x <
        ((pj.x - pi.x) * (point.y - pi.y)) / (pj.y - pi.y + 0.0) + pi.x;
    if (intersect) inside = !inside;
  }
  return inside;
}

function hitsIndexed(point: MetrePoint, rings: RingIndex[]): boolean {
  for (const item of rings) {
    if (
      point.x < item.minX ||
      point.x > item.maxX ||
      point.y < item.minY ||
      point.y > item.maxY
    ) {
      continue;
    }
    if (pointInMetreRing(point, item.ring)) return true;
  }
  return false;
}

function nearTree(point: MetrePoint, trees: MetrePoint[]): boolean {
  const radius2 = TREE_WOOD_RADIUS_METRES * TREE_WOOD_RADIUS_METRES;
  for (const tree of trees) {
    const dx = point.x - tree.x;
    const dy = point.y - tree.y;
    if (dx * dx + dy * dy <= radius2) return true;
  }
  return false;
}

/**
 * Classify a landing in local hole-metre coordinates.
 *
 * Overlap priority is deliberate and documented:
 *   water (penalty) > green > bunker > fairway > wood > rough
 *
 * Wood includes OSM wood polygons and a small radius around mapped trees.
 * Anything unmatched is rough.
 */
export function classifySurface(
  point: MetrePoint,
  index: SurfaceIndex,
): SurfaceLie {
  if (hitsIndexed(point, index.water)) return "water";
  if (hitsIndexed(point, index.green)) return "green";
  if (hitsIndexed(point, index.bunkers)) return "bunker";
  if (hitsIndexed(point, index.fairways)) return "fairway";
  if (hitsIndexed(point, index.woods) || nearTree(point, index.trees)) {
    return "wood";
  }
  return "rough";
}

export function emptyBreakdown(): Record<SurfaceLie, number> {
  return { water: 0, green: 0, bunker: 0, fairway: 0, wood: 0, rough: 0 };
}

export const SURFACE_PRIORITY_NOTE =
  "water > green > bunker > fairway > wood > rough";
