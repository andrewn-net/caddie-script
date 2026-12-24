import { hydrateCoursePack, isCoursePack } from "./osm/pack";
import { parseOsmCourse } from "./osm/parse";
import type { CoursePack } from "./osm/types";

/** Load either a normalized course pack or raw/wrapped OSM JSON. */
export function courseFromUnknown(value: unknown): CoursePack {
  if (isCoursePack(value)) return hydrateCoursePack(value);
  return parseOsmCourse(value);
}
