import { closeRing, openRing } from "./geometry";
import type { BBox, LonLat } from "./types";

type Edge = "left" | "right" | "bottom" | "top";

function inside(point: LonLat, bbox: BBox, edge: Edge): boolean {
  switch (edge) {
    case "left":
      return point.lon >= bbox.west;
    case "right":
      return point.lon <= bbox.east;
    case "bottom":
      return point.lat >= bbox.south;
    case "top":
      return point.lat <= bbox.north;
  }
}

function intersect(a: LonLat, b: LonLat, bbox: BBox, edge: Edge): LonLat {
  const dx = b.lon - a.lon;
  const dy = b.lat - a.lat;
  if (edge === "left" || edge === "right") {
    const lon = edge === "left" ? bbox.west : bbox.east;
    const t = dx === 0 ? 0 : (lon - a.lon) / dx;
    return { lon, lat: a.lat + t * dy };
  }
  const lat = edge === "bottom" ? bbox.south : bbox.north;
  const t = dy === 0 ? 0 : (lat - a.lat) / dy;
  return { lon: a.lon + t * dx, lat };
}

function clipAgainstEdge(ring: LonLat[], bbox: BBox, edge: Edge): LonLat[] {
  if (ring.length === 0) return [];
  const output: LonLat[] = [];
  for (let i = 0; i < ring.length; i += 1) {
    const current = ring[i];
    const prev = ring[(i + ring.length - 1) % ring.length];
    const currentIn = inside(current, bbox, edge);
    const prevIn = inside(prev, bbox, edge);
    if (currentIn) {
      if (!prevIn) output.push(intersect(prev, current, bbox, edge));
      output.push(current);
    } else if (prevIn) {
      output.push(intersect(prev, current, bbox, edge));
    }
  }
  return output;
}

/**
 * Sutherland–Hodgman clip of a (possibly concave) ring against a convex
 * axis-aligned bounding box. Used to trim oversized river and wood polygons.
 */
export function clipRingToBBox(ring: LonLat[], bbox: BBox): LonLat[] | null {
  let output = openRing(ring);
  if (output.length < 3) return null;
  for (const edge of ["left", "right", "bottom", "top"] as const) {
    output = clipAgainstEdge(output, bbox, edge);
    if (output.length === 0) return null;
  }
  if (output.length < 3) return null;
  return closeRing(output);
}

export function ringAreaApprox(ring: LonLat[]): number {
  const pts = openRing(ring);
  let area = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.lon * b.lat - b.lon * a.lat;
  }
  return Math.abs(area) / 2;
}
