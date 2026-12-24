export interface LonLat {
  lon: number;
  lat: number;
}

export interface MetrePoint {
  /** Metres to the right of the tee-to-green axis. */
  x: number;
  /** Metres along the tee-to-green axis (tee at 0, green positive). */
  y: number;
}

export interface BBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface OsmTags {
  [key: string]: string;
}

export interface OsmNode {
  type: "node";
  id: number;
  lat: number;
  lon: number;
  tags?: OsmTags;
}

export interface OsmWay {
  type: "way";
  id: number;
  tags?: OsmTags;
  nodes?: number[];
  geometry?: LonLat[];
  bounds?: {
    minlat: number;
    minlon: number;
    maxlat: number;
    maxlon: number;
  };
}

export interface OsmRelationMember {
  type: "node" | "way" | "relation";
  ref: number;
  role: string;
  geometry?: LonLat[];
  lat?: number;
  lon?: number;
}

export interface OsmRelation {
  type: "relation";
  id: number;
  tags?: OsmTags;
  members?: OsmRelationMember[];
  bounds?: {
    minlat: number;
    minlon: number;
    maxlat: number;
    maxlon: number;
  };
}

export type OsmElement = OsmNode | OsmWay | OsmRelation;

export interface OverpassResponse {
  version?: number;
  generator?: string;
  osm3s?: {
    timestamp_osm_base?: string;
    copyright?: string;
  };
  elements: OsmElement[];
}

/** Day 0 capture wrapper around a live Overpass payload. */
export interface OsmSnapshot {
  course?: {
    type: string;
    id: number;
    bounds?: {
      minlat: number;
      minlon: number;
      maxlat: number;
      maxlon: number;
    };
    tags?: OsmTags;
  };
  bbox?: string;
  features?: OverpassResponse;
  elements?: OsmElement[];
  generator?: string;
  osm3s?: OverpassResponse["osm3s"];
}

export interface AreaFeature {
  id: string;
  osmType: "way" | "relation";
  osmId: number;
  kind: "green" | "fairway" | "bunker" | "tee" | "water" | "wood" | "driving_range";
  name?: string;
  ring: LonLat[];
}

export interface PointFeature {
  id: string;
  osmType: "node";
  osmId: number;
  kind: "pin" | "tee" | "tree";
  position: LonLat;
}

export interface TeeFeature {
  id: string;
  osmId: number;
  point?: LonLat;
  ring?: LonLat[];
}

export interface HoleLocalFrame {
  origin: LonLat;
  axisBearingDeg: number;
  tee: MetrePoint;
  pin: MetrePoint | null;
  centerline: MetrePoint[];
  green: MetrePoint[] | null;
  fairways: MetrePoint[][];
  bunkers: MetrePoint[][];
  tees: Array<{ point?: MetrePoint; ring?: MetrePoint[] }>;
  water: MetrePoint[][];
  woods: MetrePoint[][];
  trees: MetrePoint[];
}

export interface HolePack {
  ref: number;
  osmWayId: number;
  lengthMetres: number;
  par: number | null;
  strokeIndex: number | null;
  distTag: string | null;
  centerline: LonLat[];
  tee: LonLat;
  greenTarget: LonLat;
  pin: LonLat | null;
  green: AreaFeature | null;
  fairways: AreaFeature[];
  bunkers: AreaFeature[];
  tees: TeeFeature[];
  water: AreaFeature[];
  woods: AreaFeature[];
  trees: PointFeature[];
  local: HoleLocalFrame;
}

export interface CoursePack {
  schemaVersion: 1;
  kind: "caddie-script-course-pack";
  course: {
    id: string;
    name: string;
    osm?: { type: "way" | "relation" | "node"; id: number };
    bbox: BBox;
    paddedBbox: BBox;
    origin: LonLat;
  };
  source: {
    provider: "openstreetmap";
    license: "ODbL-1.0";
    capturedAt?: string;
    overpassGenerator?: string;
    snapshotBbox?: string;
  };
  holes: HolePack[];
  unassigned: {
    greens: AreaFeature[];
    tees: TeeFeature[];
    fairways: AreaFeature[];
    bunkers: AreaFeature[];
    pins: PointFeature[];
  };
  water: AreaFeature[];
  woods: AreaFeature[];
  trees: PointFeature[];
  notes: string[];
}

export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: Array<{
    type: "Feature";
    properties: Record<string, string | number | null>;
    geometry:
      | { type: "Point"; coordinates: [number, number] }
      | { type: "LineString"; coordinates: [number, number][] }
      | { type: "Polygon"; coordinates: [number, number][][] };
  }>;
}

export const COURSE_PACK_KIND = "caddie-script-course-pack" as const;
export const COURSE_PACK_SCHEMA_VERSION = 1 as const;
