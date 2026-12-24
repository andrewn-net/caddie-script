import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseOsmCourse } from "../src/lib/osm/parse";
import { serializeCoursePack } from "../src/lib/osm/pack";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const snapshot = JSON.parse(
  readFileSync(resolve(root, "fixtures/queens-park-osm.json"), "utf8"),
) as unknown;
const pack = parseOsmCourse(snapshot);
const json = serializeCoursePack(pack);

writeFileSync(resolve(root, "src/data/queens-park-pack.json"), json);
writeFileSync(resolve(root, "public/courses/queens-park.json"), json);

console.log(
  `Wrote Queens Park pack: ${pack.holes.length} holes, ${pack.holes
    .reduce((sum, hole) => sum + hole.lengthMetres, 0)
    .toFixed(1)} m`,
);
