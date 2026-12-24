import { formatBBox, parseBBoxString } from "./osm/geometry";
import type { BBox, OverpassResponse } from "./osm/types";
import { loadOverpassCache, saveOverpassCache } from "./storage";

export const OVERPASS_MIRRORS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
] as const;

export const QUEENS_PARK_BBOX: BBox = {
  south: -38.1501214,
  west: 144.3112092,
  north: -38.1436054,
  east: 144.3239672,
};

/**
 * Query a single course bbox. Region-wide golf queries timed out in Day 0
 * testing, so callers must pass one course at a time.
 */
export function buildCourseOverpassQuery(bbox: BBox): string {
  const box = formatBBox(bbox);
  return `
[out:json][timeout:60];
(
  nwr["leisure"="golf_course"](${box});
  nwr["golf"](${box});
  way["natural"="water"](${box});
  relation["natural"="water"](${box});
  way["natural"="wood"](${box});
  way["landuse"="forest"](${box});
  node["natural"="tree"](${box});
);
out geom;
`.trim();
}

export interface FetchCourseOptions {
  bbox: BBox | string;
  useCache?: boolean;
  fetchImpl?: typeof fetch;
}

export interface FetchCourseResult {
  payload: OverpassResponse;
  mirror: string;
  fromCache: boolean;
}

function normalizeBBox(bbox: BBox | string): BBox {
  return typeof bbox === "string" ? parseBBoxString(bbox) : bbox;
}

async function postOverpass(
  url: string,
  query: string,
  fetchImpl: typeof fetch,
): Promise<OverpassResponse> {
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
    },
    body: `data=${encodeURIComponent(query)}`,
  });
  if (!response.ok) {
    throw new Error(`Overpass ${url} returned HTTP ${response.status}`);
  }
  const payload = (await response.json()) as OverpassResponse;
  if (!payload || !Array.isArray(payload.elements)) {
    throw new Error(`Overpass ${url} returned no elements`);
  }
  return payload;
}

export async function fetchCourseOverpass(
  options: FetchCourseOptions,
): Promise<FetchCourseResult> {
  const bbox = normalizeBBox(options.bbox);
  const cacheKey = formatBBox(bbox);
  if (options.useCache !== false) {
    const cached = loadOverpassCache(cacheKey);
    if (cached && typeof cached === "object" && Array.isArray((cached as OverpassResponse).elements)) {
      return {
        payload: cached as OverpassResponse,
        mirror: "localStorage",
        fromCache: true,
      };
    }
  }

  const query = buildCourseOverpassQuery(bbox);
  const fetchImpl = options.fetchImpl ?? fetch;
  const errors: string[] = [];

  for (const mirror of OVERPASS_MIRRORS) {
    try {
      const payload = await postOverpass(mirror, query, fetchImpl);
      saveOverpassCache(cacheKey, payload);
      return { payload, mirror, fromCache: false };
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  throw new Error(`All Overpass mirrors failed: ${errors.join(" | ")}`);
}

export function exportOverpassJson(payload: unknown): string {
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function importOverpassJson(text: string): unknown {
  return JSON.parse(text) as unknown;
}

export async function readJsonFile(file: File): Promise<unknown> {
  const text = await file.text();
  return importOverpassJson(text);
}
