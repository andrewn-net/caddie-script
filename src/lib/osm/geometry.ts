import type { BBox, LonLat, MetrePoint } from "./types";

const EARTH_RADIUS_M = 6_371_000;
const METRES_PER_DEG_LAT = 110_540;

export function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function toDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

export function haversineMetres(a: LonLat, b: LonLat): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function polylineLengthMetres(points: LonLat[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += haversineMetres(points[i - 1], points[i]);
  }
  return total;
}

export function closeRing(ring: LonLat[]): LonLat[] {
  if (ring.length === 0) return ring;
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first.lat === last.lat && first.lon === last.lon) return ring;
  return [...ring, { ...first }];
}

export function openRing(ring: LonLat[]): LonLat[] {
  if (ring.length > 1) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first.lat === last.lat && first.lon === last.lon) {
      return ring.slice(0, -1);
    }
  }
  return ring;
}

export function ringCentroid(ring: LonLat[]): LonLat {
  const pts = openRing(ring);
  if (pts.length === 0) return { lat: 0, lon: 0 };
  let lat = 0;
  let lon = 0;
  for (const p of pts) {
    lat += p.lat;
    lon += p.lon;
  }
  return { lat: lat / pts.length, lon: lon / pts.length };
}

export function bboxFromPoints(points: LonLat[]): BBox {
  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;
  for (const p of points) {
    south = Math.min(south, p.lat);
    north = Math.max(north, p.lat);
    west = Math.min(west, p.lon);
    east = Math.max(east, p.lon);
  }
  return { south, west, north, east };
}

export function parseBBoxString(value: string): BBox {
  const parts = value.split(",").map((part) => Number(part.trim()));
  if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
    throw new Error(`Invalid bbox string: ${value}`);
  }
  const [south, west, north, east] = parts;
  return { south, west, north, east };
}

export function formatBBox(bbox: BBox): string {
  return `${bbox.south},${bbox.west},${bbox.north},${bbox.east}`;
}

export function padBBox(bbox: BBox, metres: number): BBox {
  const midLat = (bbox.south + bbox.north) / 2;
  const dLat = metres / METRES_PER_DEG_LAT;
  const dLon = metres / (111_320 * Math.max(0.2, Math.cos(toRad(midLat))));
  return {
    south: bbox.south - dLat,
    west: bbox.west - dLon,
    north: bbox.north + dLat,
    east: bbox.east + dLon,
  };
}

export function bboxContains(bbox: BBox, point: LonLat): boolean {
  return (
    point.lat >= bbox.south &&
    point.lat <= bbox.north &&
    point.lon >= bbox.west &&
    point.lon <= bbox.east
  );
}

export function holeViewBBox(points: LonLat[], padMetres: number): BBox {
  return padBBox(bboxFromPoints(points), padMetres);
}

export function bboxIntersectsRing(bbox: BBox, ring: LonLat[]): boolean {
  if (ring.some((p) => bboxContains(bbox, p))) return true;
  const rb = bboxFromPoints(ring);
  return !(
    rb.north < bbox.south ||
    rb.south > bbox.north ||
    rb.east < bbox.west ||
    rb.west > bbox.east
  );
}

export function ringExtendsOutside(bbox: BBox, ring: LonLat[]): boolean {
  return ring.some((p) => !bboxContains(bbox, p));
}

/** Local east/north metres relative to an origin (equirectangular). */
export function projectToEastNorth(point: LonLat, origin: LonLat): { east: number; north: number } {
  const north = (point.lat - origin.lat) * METRES_PER_DEG_LAT;
  const east =
    (point.lon - origin.lon) * 111_320 * Math.cos(toRad(origin.lat));
  return { east, north };
}

export function eastNorthToLonLat(
  east: number,
  north: number,
  origin: LonLat,
): LonLat {
  return {
    lat: origin.lat + north / METRES_PER_DEG_LAT,
    lon: origin.lon + east / (111_320 * Math.cos(toRad(origin.lat))),
  };
}

export function bearingDeg(from: LonLat, to: LonLat): number {
  const { east, north } = projectToEastNorth(to, from);
  const deg = toDeg(Math.atan2(east, north));
  return (deg + 360) % 360;
}

/**
 * Rotate east/north so the tee-to-green axis points +Y and the golfer's
 * right-hand side is +X.
 */
export function eastNorthToHoleFrame(
  east: number,
  north: number,
  axisEast: number,
  axisNorth: number,
): MetrePoint {
  const len = Math.hypot(axisEast, axisNorth) || 1;
  const ux = axisEast / len;
  const uy = axisNorth / len;
  return {
    x: east * uy - north * ux,
    y: east * ux + north * uy,
  };
}

function distPointToSegmentMetres(point: LonLat, a: LonLat, b: LonLat): number {
  const p = projectToEastNorth(point, point);
  const pa = projectToEastNorth(a, point);
  const pb = projectToEastNorth(b, point);
  const vx = pb.east - pa.east;
  const vy = pb.north - pa.north;
  const wx = p.east - pa.east;
  const wy = p.north - pa.north;
  const len2 = vx * vx + vy * vy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  const dx = pa.east + t * vx - p.east;
  const dy = pa.north + t * vy - p.north;
  return Math.hypot(dx, dy);
}

export function distPointToPolylineMetres(point: LonLat, line: LonLat[]): number {
  if (line.length === 0) return Infinity;
  if (line.length === 1) return haversineMetres(point, line[0]);
  let best = Infinity;
  for (let i = 1; i < line.length; i += 1) {
    best = Math.min(best, distPointToSegmentMetres(point, line[i - 1], line[i]));
  }
  return best;
}

export function pointInRing(point: LonLat, ring: LonLat[]): boolean {
  const pts = openRing(ring);
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
    const pi = pts[i];
    const pj = pts[j];
    const intersect =
      pi.lat > point.lat !== pj.lat > point.lat &&
      point.lon <
        ((pj.lon - pi.lon) * (point.lat - pi.lat)) / (pj.lat - pi.lat + 0.0) +
          pi.lon;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function minRingDistanceToPolyline(ring: LonLat[], line: LonLat[]): number {
  let best = Infinity;
  for (const p of openRing(ring)) {
    best = Math.min(best, distPointToPolylineMetres(p, line));
  }
  return best;
}

export function ringNearPolyline(
  ring: LonLat[],
  line: LonLat[],
  maxMetres: number,
): boolean {
  if (line.some((p) => pointInRing(p, ring))) return true;
  if (minRingDistanceToPolyline(ring, line) <= maxMetres) return true;
  const centroid = ringCentroid(ring);
  return distPointToPolylineMetres(centroid, line) <= maxMetres;
}

export function nearestBy<T>(
  items: T[],
  score: (item: T) => number,
): { item: T; score: number } | null {
  let best: { item: T; score: number } | null = null;
  for (const item of items) {
    const value = score(item);
    if (!best || value < best.score) best = { item, score: value };
  }
  return best;
}
