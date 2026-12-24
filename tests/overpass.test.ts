import { describe, expect, it, vi } from "vitest";
import {
  buildCourseOverpassQuery,
  fetchCourseOverpass,
  OVERPASS_MIRRORS,
  QUEENS_PARK_BBOX,
} from "../src/lib/overpass";

describe("Overpass client", () => {
  it("builds a single-bbox golf query", () => {
    const query = buildCourseOverpassQuery(QUEENS_PARK_BBOX);
    expect(query).toContain("-38.1501214,144.3112092,-38.1436054,144.3239672");
    expect(query).toContain('nwr["golf"]');
    expect(query).toContain("out geom");
    expect(query).not.toContain("Victoria");
  });

  it("falls back to the second mirror when the first fails", async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url === OVERPASS_MIRRORS[0]) {
        return new Response("nope", { status: 504 });
      }
      return new Response(
        JSON.stringify({
          elements: [{ type: "node", id: 1, lat: 0, lon: 0 }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const result = await fetchCourseOverpass({
      bbox: QUEENS_PARK_BBOX,
      useCache: false,
      fetchImpl,
    });
    expect(result.mirror).toBe(OVERPASS_MIRRORS[1]);
    expect(result.payload.elements).toHaveLength(1);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
