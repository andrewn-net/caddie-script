import { useEffect, useMemo, useState } from "react";
import queensParkPack from "./data/queens-park-pack.json";
import { Attribution } from "./components/Attribution";
import { CourseLoader } from "./components/CourseLoader";
import { HoleMap } from "./components/HoleMap";
import { HoleSwitcher } from "./components/HoleSwitcher";
import { UnitToggle } from "./components/UnitToggle";
import { courseFromUnknown } from "./lib/courseIo";
import type { CoursePack } from "./lib/osm/types";
import {
  loadCachedCourse,
  loadScorecard,
  loadUnits,
  saveCachedCourse,
  saveScorecard,
  saveUnits,
  type Scorecard,
} from "./lib/storage";
import { formatDistance, type DistanceUnit } from "./lib/units";

function bundledQueensPark(): CoursePack {
  return courseFromUnknown(queensParkPack);
}

function parseOptionalInt(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) ? n : null;
}

export default function App() {
  const [pack, setPack] = useState<CoursePack>(() => {
    const cached = loadCachedCourse();
    return cached ? courseFromUnknown(cached) : bundledQueensPark();
  });
  const [sourceLabel, setSourceLabel] = useState("Bundled Queens Park sample");
  const [activeRef, setActiveRef] = useState(pack.holes[0]?.ref ?? 1);
  const [unit, setUnit] = useState<DistanceUnit>(() => loadUnits());
  const [scorecard, setScorecard] = useState<Scorecard>(() =>
    loadScorecard(pack.course.id),
  );

  const hole = useMemo(
    () => pack.holes.find((item) => item.ref === activeRef) ?? pack.holes[0],
    [pack, activeRef],
  );

  useEffect(() => {
    saveUnits(unit);
  }, [unit]);

  useEffect(() => {
    saveCachedCourse(pack);
    setScorecard(loadScorecard(pack.course.id));
    setActiveRef(pack.holes[0]?.ref ?? 1);
  }, [pack]);

  useEffect(() => {
    saveScorecard(pack.course.id, scorecard);
  }, [pack.course.id, scorecard]);

  if (!hole) {
    return <p className="p-6">This course pack has no holes.</p>;
  }

  const holeScore = scorecard[String(hole.ref)] ?? {
    par: hole.par,
    strokeIndex: hole.strokeIndex,
  };
  const totalMetres = pack.holes.reduce((sum, item) => sum + item.lengthMetres, 0);

  function updateScore(field: "par" | "strokeIndex", raw: string) {
    const nextValue = parseOptionalInt(raw);
    setScorecard((current) => ({
      ...current,
      [String(hole.ref)]: {
        par: field === "par" ? nextValue : (current[String(hole.ref)]?.par ?? hole.par),
        strokeIndex:
          field === "strokeIndex"
            ? nextValue
            : (current[String(hole.ref)]?.strokeIndex ?? hole.strokeIndex),
      },
    }));
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-4xl flex-col px-4 py-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-[#1b5c34] uppercase">
            Caddie Script
          </p>
          <h1 className="mt-1 text-2xl font-semibold">{pack.course.name}</h1>
          <p className="mt-1 text-sm text-[#4b5a50]">
            {pack.holes.length} holes · {formatDistance(totalMetres, unit)} · {sourceLabel}
          </p>
        </div>
        <UnitToggle unit={unit} onChange={setUnit} />
      </header>

      <main className="mt-5 flex flex-1 flex-col gap-4">
        <HoleSwitcher
          refs={pack.holes.map((item) => item.ref)}
          activeRef={hole.ref}
          onChange={setActiveRef}
        />

        <section className="rounded-2xl border border-[#d7d0bf] bg-[#fffdf7] p-3 shadow-sm">
          <div className="mb-3 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold">Hole {hole.ref}</h2>
              <p className="text-sm text-[#4b5a50]">
                Tee-to-green {formatDistance(hole.lengthMetres, unit)}
                {hole.osmWayId ? ` · OSM way/${hole.osmWayId}` : ""}
              </p>
            </div>
            <div className="flex gap-2">
              <label className="text-xs font-semibold text-[#4b5a50]">
                Par
                <input
                  className="mt-1 block w-14 rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
                  inputMode="numeric"
                  value={holeScore.par ?? ""}
                  placeholder="—"
                  onChange={(event) => updateScore("par", event.target.value)}
                />
              </label>
              <label className="text-xs font-semibold text-[#4b5a50]">
                SI
                <input
                  className="mt-1 block w-14 rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
                  inputMode="numeric"
                  value={holeScore.strokeIndex ?? ""}
                  placeholder="—"
                  onChange={(event) => updateScore("strokeIndex", event.target.value)}
                />
              </label>
            </div>
          </div>
          <HoleMap hole={hole} />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4b5a50]">
            <li>Fairways {hole.fairways.length}</li>
            <li>Bunkers {hole.bunkers.length}</li>
            <li>Tees {hole.tees.length}</li>
            <li>Water {hole.water.length}</li>
            <li>Trees {hole.trees.length}</li>
            <li>{hole.pin ? "Pin mapped" : "Pin inferred"}</li>
          </ul>
        </section>

        <CourseLoader
          pack={pack}
          onLoad={(next, label) => {
            setPack(next);
            setSourceLabel(label);
          }}
        />
      </main>

      <Attribution />
    </div>
  );
}
