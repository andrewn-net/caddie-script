import { useState } from "react";
import { courseFromUnknown } from "../lib/courseIo";
import {
  fetchCourseOverpass,
  QUEENS_PARK_BBOX,
  readJsonFile,
} from "../lib/overpass";
import { formatBBox, parseBBoxString } from "../lib/osm/geometry";
import {
  coursePackToGeoJson,
  downloadTextFile,
  serializeCoursePack,
} from "../lib/osm/pack";
import type { CoursePack } from "../lib/osm/types";

interface CourseLoaderProps {
  pack: CoursePack;
  onLoad: (pack: CoursePack, sourceLabel: string) => void;
}

export function CourseLoader({ pack, onLoad }: CourseLoaderProps) {
  const [bboxText, setBboxText] = useState(formatBBox(QUEENS_PARK_BBOX));
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function handleImport(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setStatus("Reading file…");
    try {
      const value = await readJsonFile(file);
      const next = courseFromUnknown(value);
      onLoad(next, `Imported ${file.name}`);
      setStatus(`Loaded ${next.course.name} from file`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleFetch() {
    setBusy(true);
    setStatus("Fetching one course bbox from Overpass…");
    try {
      const bbox = parseBBoxString(bboxText);
      const result = await fetchCourseOverpass({ bbox });
      const next = courseFromUnknown(result.payload);
      onLoad(next, result.fromCache ? "Overpass cache" : result.mirror);
      setStatus(
        result.fromCache
          ? `Loaded ${next.course.name} from local cache`
          : `Loaded ${next.course.name} via ${result.mirror}`,
      );
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Overpass fetch failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#d7d0bf] bg-[#fffdf7] p-4 shadow-sm">
      <h2 className="text-base font-semibold">Course source</h2>
      <p className="mt-1 text-sm text-[#4b5a50]">
        Queens Park is bundled for offline use. Import a course pack or OSM JSON,
        or fetch one Overpass bbox at a time.
      </p>
      <div className="mt-3 flex flex-col gap-3">
        <label className="text-sm font-medium">
          Import JSON
          <input
            className="mt-1 block w-full text-sm"
            type="file"
            accept="application/json,.json"
            disabled={busy}
            onChange={(event) => {
              void handleImport(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </label>
        <label className="text-sm font-medium">
          Overpass bbox (south,west,north,east)
          <input
            className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-3 py-2 text-sm"
            value={bboxText}
            onChange={(event) => setBboxText(event.target.value)}
            spellCheck={false}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-full bg-[#1b5c34] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
            disabled={busy}
            onClick={() => {
              void handleFetch();
            }}
          >
            Fetch bbox
          </button>
          <button
            type="button"
            className="rounded-full border border-[#d7d0bf] bg-white px-4 py-2 text-sm font-semibold"
            onClick={() =>
              downloadTextFile(
                `${pack.course.id}.json`,
                serializeCoursePack(pack),
                "application/json",
              )
            }
          >
            Export pack
          </button>
          <button
            type="button"
            className="rounded-full border border-[#d7d0bf] bg-white px-4 py-2 text-sm font-semibold"
            onClick={() =>
              downloadTextFile(
                `${pack.course.id}.geojson`,
                `${JSON.stringify(coursePackToGeoJson(pack), null, 2)}\n`,
                "application/geo+json",
              )
            }
          >
            Export GeoJSON
          </button>
        </div>
        {status ? <p className="text-sm text-[#4b5a50]">{status}</p> : null}
      </div>
    </section>
  );
}
