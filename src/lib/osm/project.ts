import {
  bearingDeg,
  eastNorthToHoleFrame,
  projectToEastNorth,
} from "./geometry";
import type { HoleLocalFrame, LonLat, MetrePoint } from "./types";

export interface HoleProjectionInput {
  tee: LonLat;
  target: LonLat;
  pin: LonLat | null;
  centerline: LonLat[];
  green: LonLat[] | null;
  fairways: LonLat[][];
  bunkers: LonLat[][];
  tees: Array<{ point?: LonLat; ring?: LonLat[] }>;
  water: LonLat[][];
  woods: LonLat[][];
  trees: LonLat[];
}

function projectPoint(
  point: LonLat,
  origin: LonLat,
  axisEast: number,
  axisNorth: number,
): MetrePoint {
  const { east, north } = projectToEastNorth(point, origin);
  return eastNorthToHoleFrame(east, north, axisEast, axisNorth);
}

function projectRing(
  ring: LonLat[],
  origin: LonLat,
  axisEast: number,
  axisNorth: number,
): MetrePoint[] {
  return ring.map((point) => projectPoint(point, origin, axisEast, axisNorth));
}

/** Project WGS84 hole geometry into a tee-origin, tee-to-green metre frame. */
export function projectHoleToLocalMetres(input: HoleProjectionInput): HoleLocalFrame {
  const origin = input.tee;
  const axis = projectToEastNorth(input.target, origin);
  const axisEast = axis.east;
  const axisNorth = axis.north;
  const project = (point: LonLat) =>
    projectPoint(point, origin, axisEast, axisNorth);

  return {
    origin,
    axisBearingDeg: bearingDeg(input.tee, input.target),
    tee: { x: 0, y: 0 },
    pin: input.pin ? project(input.pin) : null,
    centerline: input.centerline.map(project),
    green: input.green ? projectRing(input.green, origin, axisEast, axisNorth) : null,
    fairways: input.fairways.map((ring) =>
      projectRing(ring, origin, axisEast, axisNorth),
    ),
    bunkers: input.bunkers.map((ring) =>
      projectRing(ring, origin, axisEast, axisNorth),
    ),
    tees: input.tees.map((tee) => ({
      point: tee.point ? project(tee.point) : undefined,
      ring: tee.ring ? projectRing(tee.ring, origin, axisEast, axisNorth) : undefined,
    })),
    water: input.water.map((ring) =>
      projectRing(ring, origin, axisEast, axisNorth),
    ),
    woods: input.woods.map((ring) =>
      projectRing(ring, origin, axisEast, axisNorth),
    ),
    trees: input.trees.map(project),
  };
}
