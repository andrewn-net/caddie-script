import { useEffect, useMemo, useState } from "react";
import queensParkPack from "./data/queens-park-pack.json";
import { AppTabs, type AppTab } from "./components/AppTabs";
import { Attribution } from "./components/Attribution";
import { BagEditor } from "./components/BagEditor";
import { CourseLoader } from "./components/CourseLoader";
import { HoleMap } from "./components/HoleMap";
import { HoleSwitcher } from "./components/HoleSwitcher";
import { RecommendedPlay } from "./components/RecommendedPlay";
import { UnitToggle } from "./components/UnitToggle";
import { WindPanel } from "./components/WindPanel";
import { courseFromUnknown } from "./lib/courseIo";
import { effectiveCarryM, effectiveTotalM, type BagProfile } from "./lib/bag";
import type { CoursePack } from "./lib/osm/types";
import {
  holeToOptimizeInput,
  optimizeHole,
  type HoleOptimization,
  type Strategy,
} from "./lib/optimizer";
import { compassLabel, type WindVector } from "./lib/physics";
import { planClubShot } from "./lib/shotPlan";
import {
  loadBag,
  loadCachedCourse,
  loadClubOverlay,
  loadOptimizerOverlay,
  loadScorecard,
  loadSelectedClubId,
  loadStrategy,
  loadTeeTime,
  loadUnits,
  loadWindOverride,
  saveBag,
  saveCachedCourse,
  saveClubOverlay,
  saveOptimizerOverlay,
  saveScorecard,
  saveSelectedClubId,
  saveStrategy,
  saveTeeTime,
  saveUnits,
  saveWindOverride,
  type Scorecard,
} from "./lib/storage";
import { formatDistance, type DistanceUnit } from "./lib/units";
import {
  defaultTimezoneFor,
  fetchHourlyWind,
  pickHourlyWind,
  zonedDateHour,
  type HourlyWind,
  type ManualWindOverride,
  type WindForecast,
} from "./lib/weather";

function bundledQueensPark(): CoursePack {
  return courseFromUnknown(queensParkPack);
}

function parseOptionalInt(value: string): number | null {
  if (value.trim() === "") return null;
  const n = Number(value);
  return Number.isInteger(n) ? n : null;
}

const QUEENS_PARK_FALLBACK_TZ = "Australia/Melbourne";

function initialTeeTime(): { date: string; hour: number } {
  const stored = loadTeeTime();
  if (stored && stored.date && Number.isInteger(stored.hour)) return stored;
  return zonedDateHour(QUEENS_PARK_FALLBACK_TZ);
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
  const [tab, setTab] = useState<AppTab>("hole");
  const [bag, setBag] = useState<BagProfile>(() => loadBag());
  const [selectedClubId, setSelectedClubId] = useState<string | null>(
    () => loadSelectedClubId() ?? loadBag().clubs[0]?.id ?? null,
  );
  const [overlayEnabled, setOverlayEnabled] = useState(() => loadClubOverlay());
  const [optimizerOverlay, setOptimizerOverlay] = useState(() =>
    loadOptimizerOverlay(),
  );
  const [strategy, setStrategy] = useState<Strategy>(() => loadStrategy());
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [teeTime, setTeeTime] = useState(initialTeeTime);
  const [override, setOverride] = useState<ManualWindOverride>(() =>
    loadWindOverride(),
  );
  const [forecast, setForecast] = useState<WindForecast | null>(null);
  const [forecastHour, setForecastHour] = useState<HourlyWind | null>(null);
  const [windStatus, setWindStatus] = useState("Loading tee-time wind…");
  const [windBusy, setWindBusy] = useState(false);

  const hole = useMemo(
    () => pack.holes.find((item) => item.ref === activeRef) ?? pack.holes[0],
    [pack, activeRef],
  );

  const selectedClub = useMemo(
    () => bag.clubs.find((club) => club.id === selectedClubId) ?? bag.clubs[0] ?? null,
    [bag, selectedClubId],
  );

  const activeWind: WindVector | null = override.enabled
    ? {
        speedKmh: override.speedKmh,
        directionFromDeg: override.directionFromDeg,
        gustsKmh: override.gustsKmh,
      }
    : forecastHour
      ? {
          speedKmh: forecastHour.windSpeedKmh,
          directionFromDeg: forecastHour.windDirectionFromDeg,
          gustsKmh: forecastHour.windGustsKmh,
        }
      : null;

  const overlay = useMemo(() => {
    if (!hole || !selectedClub || !overlayEnabled || optimizerOverlay) return null;
    return planClubShot(
      selectedClub,
      activeWind,
      hole.local.axisBearingDeg,
      hole.lengthMetres,
    );
  }, [hole, selectedClub, overlayEnabled, optimizerOverlay, activeWind]);

  const holeScorePreview = hole
    ? (scorecard[String(hole.ref)] ?? {
        par: hole.par,
        strokeIndex: hole.strokeIndex,
      })
    : null;

  const plan: HoleOptimization | null = useMemo(() => {
    if (!hole) return null;
    try {
      return optimizeHole(
        holeToOptimizeInput(
          hole,
          bag.clubs,
          activeWind,
          strategy,
          holeScorePreview?.par ?? null,
        ),
      );
    } catch {
      return null;
    }
  }, [hole, bag.clubs, activeWind, strategy, holeScorePreview?.par]);

  const previewResult =
    plan?.ranked.find((item) => item.candidate.id === previewId) ??
    plan?.recommended ??
    null;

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

  useEffect(() => {
    saveBag(bag);
    if (selectedClub && selectedClub.id !== selectedClubId) {
      setSelectedClubId(selectedClub.id);
    }
  }, [bag, selectedClub, selectedClubId]);

  useEffect(() => {
    if (selectedClubId) saveSelectedClubId(selectedClubId);
  }, [selectedClubId]);

  useEffect(() => {
    saveClubOverlay(overlayEnabled);
  }, [overlayEnabled]);

  useEffect(() => {
    saveOptimizerOverlay(optimizerOverlay);
  }, [optimizerOverlay]);

  useEffect(() => {
    saveStrategy(strategy);
  }, [strategy]);

  useEffect(() => {
    setPreviewId(null);
  }, [hole?.ref, strategy]);

  useEffect(() => {
    saveTeeTime(teeTime);
  }, [teeTime]);

  useEffect(() => {
    saveWindOverride(override);
  }, [override]);

  async function refreshWind(forceNetwork = false) {
    setWindBusy(true);
    setWindStatus("Fetching hourly wind…");
    try {
      const result = await fetchHourlyWind({
        latitude: pack.course.origin.lat,
        longitude: pack.course.origin.lon,
        date: teeTime.date,
        timezone: defaultTimezoneFor(pack.course.origin.lat, pack.course.origin.lon),
        useCache: !forceNetwork,
      });
      setForecast(result.forecast);
      const hour = pickHourlyWind(result.forecast, teeTime.date, teeTime.hour);
      setForecastHour(hour);
      setWindStatus(
        result.fromCache
          ? `Using cached Open-Meteo forecast for ${teeTime.date}`
          : `Open-Meteo hourly wind for ${teeTime.date} (${result.forecast.timezone})`,
      );
    } catch (error) {
      setForecastHour(null);
      setWindStatus(
        error instanceof Error
          ? `${error.message}. Switch on a manual override to keep planning.`
          : "Wind forecast unavailable. Use a manual override.",
      );
    } finally {
      setWindBusy(false);
    }
  }

  useEffect(() => {
    void refreshWind(false);
    // Fetch when the course origin or tee-time date changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack.course.origin.lat, pack.course.origin.lon, teeTime.date]);

  useEffect(() => {
    if (!forecast) return;
    setForecastHour(pickHourlyWind(forecast, teeTime.date, teeTime.hour));
  }, [forecast, teeTime.date, teeTime.hour]);

  if (!hole) {
    return <p className="p-6">This course pack has no holes.</p>;
  }

  const holeScore = scorecard[String(hole.ref)] ?? {
    par: hole.par,
    strokeIndex: hole.strokeIndex,
  };
  const totalMetres = pack.holes.reduce((sum, item) => sum + item.lengthMetres, 0);
  const playsLike = overlay?.playsLikeMetres ?? hole.lengthMetres;
  const timezone =
    forecast?.timezone ??
    defaultTimezoneFor(pack.course.origin.lat, pack.course.origin.lon);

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

      <div className="mt-4">
        <AppTabs tab={tab} onChange={setTab} />
      </div>

      <main className="mt-5 flex flex-1 flex-col gap-4">
        {tab === "hole" ? (
          <>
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
                  {activeWind ? (
                    <p className="text-sm font-semibold text-[#1b5c34]">
                      Plays like {formatDistance(playsLike, unit)}
                    </p>
                  ) : null}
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

              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <label className="text-xs font-semibold text-[#4b5a50]">
                  Tee club
                  <select
                    className="mt-1 block w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22] sm:w-44"
                    value={selectedClub?.id ?? ""}
                    onChange={(event) => setSelectedClubId(event.target.value)}
                  >
                    {bag.clubs.map((club) => (
                      <option key={club.id} value={club.id}>
                        {club.shortLabel} · {club.name} ·{" "}
                        {formatDistance(effectiveCarryM(club), unit)} carry ·{" "}
                        {formatDistance(effectiveTotalM(club), unit)} total
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-col gap-1">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={overlayEnabled}
                      disabled={optimizerOverlay}
                      onChange={(event) => setOverlayEnabled(event.target.checked)}
                    />
                    Club overlay
                  </label>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={optimizerOverlay}
                      onChange={(event) =>
                        setOptimizerOverlay(event.target.checked)
                      }
                    />
                    Optimizer overlay
                  </label>
                  {optimizerOverlay ? (
                    <p className="text-[11px] text-[#4b5a50]">
                      Club overlay hides while the optimizer overlay is on.
                    </p>
                  ) : null}
                </div>
              </div>

              {activeWind ? (
                <p className="mb-3 text-sm text-[#4b5a50]">
                  Wind {activeWind.speedKmh.toFixed(0)} km/h from{" "}
                  {compassLabel(activeWind.directionFromDeg)}
                  {activeWind.gustsKmh != null
                    ? ` · gusts ${activeWind.gustsKmh.toFixed(0)} km/h`
                    : ""}
                  {forecastHour && !override.enabled
                    ? ` · rain ${Math.round(forecastHour.precipitationProbability)}%`
                    : ""}
                  {override.enabled ? " · manual" : ""}
                  {overlay
                    ? ` · ${selectedClub?.shortLabel} drift ${formatDistance(
                        Math.abs(overlay.driftMetres),
                        unit,
                        1,
                      )} ${overlay.driftMetres >= 0 ? "right" : "left"}`
                    : ""}
                </p>
              ) : (
                <p className="mb-3 text-sm text-[#4b5a50]">{windStatus}</p>
              )}

              <HoleMap
                hole={hole}
                unit={unit}
                wind={activeWind}
                overlay={overlay}
                optimizer={optimizerOverlay ? previewResult : null}
              />
              {optimizerOverlay && previewResult ? (
                <p className="mt-2 text-xs text-[#4b5a50]">
                  Optimizer: dashed green line is the aim, red dot is the
                  wind-adjusted landing, black dot is the simulated mean, solid
                  ellipse is 1σ, dashed ellipse is 2σ, and the shot cloud is
                  colour-coded by surface.
                </p>
              ) : overlay ? (
                <p className="mt-2 text-xs text-[#4b5a50]">
                  Overlay: white dot is still-air carry, red dot is wind-adjusted
                  landing, solid ellipse is 1σ, dashed ellipse is 2σ.
                </p>
              ) : null}
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4b5a50]">
                <li>Fairways {hole.fairways.length}</li>
                <li>Bunkers {hole.bunkers.length}</li>
                <li>Tees {hole.tees.length}</li>
                <li>Water {hole.water.length}</li>
                <li>Trees {hole.trees.length}</li>
                <li>{hole.pin ? "Pin mapped" : "Pin inferred"}</li>
              </ul>
            </section>

            <RecommendedPlay
              plan={plan}
              unit={unit}
              strategy={strategy}
              previewId={previewId}
              onStrategyChange={setStrategy}
              onPreview={setPreviewId}
            />

            <CourseLoader
              pack={pack}
              onLoad={(next, label) => {
                setPack(next);
                setSourceLabel(label);
              }}
            />
          </>
        ) : null}

        {tab === "bag" ? (
          <BagEditor
            bag={bag}
            unit={unit}
            selectedClubId={selectedClub?.id ?? null}
            onChange={setBag}
            onSelectClub={setSelectedClubId}
          />
        ) : null}

        {tab === "wind" ? (
          <WindPanel
            date={teeTime.date}
            hour={teeTime.hour}
            forecastHour={forecastHour}
            override={override}
            status={windStatus}
            busy={windBusy}
            timezone={timezone}
            onDateChange={(date) => setTeeTime((current) => ({ ...current, date }))}
            onHourChange={(hour) => setTeeTime((current) => ({ ...current, hour }))}
            onOverrideChange={setOverride}
            onRefresh={() => {
              void refreshWind(true);
            }}
          />
        ) : null}
      </main>

      <Attribution weatherActive />
    </div>
  );
}
