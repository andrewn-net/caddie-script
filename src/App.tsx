import { useEffect, useMemo, useState } from "react";
import queensParkPack from "./data/queens-park-pack.json";
import { AppTabs, type AppTab } from "./components/AppTabs";
import { BagEditor } from "./components/BagEditor";
import { CardPanel } from "./components/CardPanel";
import { CourseDataSheet } from "./components/CourseDataSheet";
import { PlayView, type OverlayMode } from "./components/PlayView";
import { PrintPocketCard } from "./components/PrintPocketCard";
import { TopBar } from "./components/TopBar";
import { WindPanel } from "./components/WindPanel";
import { courseFromUnknown } from "./lib/courseIo";
import { type BagProfile } from "./lib/bag";
import {
  buildPocketCard,
  type WatchCueExportInput,
} from "./lib/export";
import type { CoursePack } from "./lib/osm/types";
import {
  compileCourse,
  holeToOptimizeInput,
  optimizeHole,
  type HoleOptimization,
  type Strategy,
} from "./lib/optimizer";
import { type WindVector } from "./lib/physics";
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
import { type DistanceUnit } from "./lib/units";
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

function overlayModeFromFlags(
  optimizerOverlay: boolean,
  clubOverlay: boolean,
): OverlayMode {
  if (optimizerOverlay) return "cloud";
  if (clubOverlay) return "club";
  return "clean";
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
  const [tab, setTab] = useState<AppTab>("play");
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
  const [windFromCache, setWindFromCache] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [offlineReady, setOfflineReady] = useState(false);
  const [coursePlans, setCoursePlans] = useState<HoleOptimization[] | null>(null);
  const [compileBusy, setCompileBusy] = useState(false);

  const hole = useMemo(
    () => pack.holes.find((item) => item.ref === activeRef) ?? pack.holes[0],
    [pack, activeRef],
  );

  const selectedClub = useMemo(
    () => bag.clubs.find((club) => club.id === selectedClubId) ?? bag.clubs[0] ?? null,
    [bag, selectedClubId],
  );

  const activeWind: WindVector | null = useMemo(() => {
    if (override.enabled) {
      return {
        speedKmh: override.speedKmh,
        directionFromDeg: override.directionFromDeg,
        gustsKmh: override.gustsKmh,
      };
    }
    if (!forecastHour) return null;
    return {
      speedKmh: forecastHour.windSpeedKmh,
      directionFromDeg: forecastHour.windDirectionFromDeg,
      gustsKmh: forecastHour.windGustsKmh,
    };
  }, [override, forecastHour]);

  const overlayMode = overlayModeFromFlags(optimizerOverlay, overlayEnabled);

  const overlay = useMemo(() => {
    if (!hole || !selectedClub || overlayMode !== "club") return null;
    return planClubShot(
      selectedClub,
      activeWind,
      hole.local.axisBearingDeg,
      hole.lengthMetres,
    );
  }, [hole, selectedClub, overlayMode, activeWind]);

  const holeScorePreview = hole
    ? (scorecard[String(hole.ref)] ?? {
        par: hole.par,
        strokeIndex: hole.strokeIndex,
      })
    : null;

  const plan: HoleOptimization | null = useMemo(() => {
    if (!hole) return null;
    const cached = coursePlans?.find((item) => item.holeRef === hole.ref);
    if (cached && cached.strategy === strategy) return cached;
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
  }, [hole, bag.clubs, activeWind, strategy, holeScorePreview?.par, coursePlans]);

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

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.ready.then(() => setOfflineReady(true));
  }, []);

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
      setWindFromCache(result.fromCache);
      const hour = pickHourlyWind(result.forecast, teeTime.date, teeTime.hour);
      setForecastHour(hour);
      setWindStatus(
        result.fromCache
          ? `Using cached Open-Meteo forecast for ${teeTime.date}`
          : `Open-Meteo hourly wind for ${teeTime.date} (${result.forecast.timezone})`,
      );
    } catch (error) {
      setForecastHour(null);
      setWindFromCache(false);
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

  useEffect(() => {
    let cancelled = false;
    setCompileBusy(true);
    setCoursePlans(null);
    const handle = window.setTimeout(() => {
      try {
        const plans = compileCourse(
          pack.holes.map((item) => {
            const score = scorecard[String(item.ref)];
            return holeToOptimizeInput(
              item,
              bag.clubs,
              activeWind,
              strategy,
              score?.par ?? item.par,
            );
          }),
        );
        if (!cancelled) setCoursePlans(plans);
      } catch {
        if (!cancelled) setCoursePlans(null);
      } finally {
        if (!cancelled) setCompileBusy(false);
      }
    }, 20);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [pack, bag.clubs, activeWind, strategy, scorecard]);

  if (!hole) {
    return <p className="p-6">This course pack has no holes.</p>;
  }

  const holeScore = scorecard[String(hole.ref)] ?? {
    par: hole.par,
    strokeIndex: hole.strokeIndex,
  };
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

  function setOverlayMode(mode: OverlayMode) {
    if (mode === "cloud") {
      setOptimizerOverlay(true);
      setOverlayEnabled(true);
      return;
    }
    setOptimizerOverlay(false);
    setOverlayEnabled(mode === "club");
  }

  const watchInput: WatchCueExportInput | null = coursePlans
    ? {
        courseName: pack.course.name,
        date: teeTime.date,
        hour: teeTime.hour,
        wind: activeWind,
        strategy,
        unit,
        holes: pack.holes.map((item) => ({
          ref: item.ref,
          lengthMetres: item.lengthMetres,
          plan:
            coursePlans.find((entry) => entry.holeRef === item.ref) ??
            coursePlans[0],
        })),
      }
    : null;

  const pocket =
    coursePlans && watchInput
      ? buildPocketCard({
          pack,
          plans: coursePlans,
          clubs: bag.clubs,
          wind: activeWind,
          strategy,
          unit,
          date: teeTime.date,
          hour: teeTime.hour,
          scorecard,
        })
      : null;

  return (
    <div className="app-shell">
      <div className="app-frame">
        <TopBar
          courseName={pack.course.name}
          wind={activeWind}
          unit={unit}
          onUnitChange={setUnit}
          onWindClick={() => setTab("wind")}
          onSettingsClick={() => setSettingsOpen(true)}
        />
        <AppTabs tab={tab} onChange={setTab} variant="desktop" />

        <main className="app-main">
          {tab === "play" ? (
            <PlayView
              refs={pack.holes.map((item) => item.ref)}
              hole={hole}
              unit={unit}
              par={holeScore.par}
              strokeIndex={holeScore.strokeIndex}
              wind={activeWind}
              overlay={overlay}
              plan={plan}
              previewId={previewId}
              strategy={strategy}
              overlayMode={overlayMode}
              onHoleChange={setActiveRef}
              onParChange={(value) => updateScore("par", value)}
              onStrokeIndexChange={(value) => updateScore("strokeIndex", value)}
              onOverlayMode={setOverlayMode}
              onStrategyChange={setStrategy}
              onPreview={setPreviewId}
            />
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
              fromCache={windFromCache}
              onDateChange={(date) => setTeeTime((current) => ({ ...current, date }))}
              onHourChange={(hour) => setTeeTime((current) => ({ ...current, hour }))}
              onOverrideChange={setOverride}
              onRefresh={() => {
                void refreshWind(true);
              }}
            />
          ) : null}

          {tab === "card" ? (
            <CardPanel
              busy={compileBusy}
              unit={unit}
              plans={coursePlans}
              watchInput={watchInput}
              pocket={pocket}
              onJumpToHole={(ref) => {
                setActiveRef(ref);
                setTab("play");
              }}
            />
          ) : null}
        </main>

        <AppTabs tab={tab} onChange={setTab} />
      </div>

      <CourseDataSheet
        open={settingsOpen}
        pack={pack}
        sourceLabel={sourceLabel}
        offlineReady={offlineReady}
        weatherCached={windFromCache}
        onClose={() => setSettingsOpen(false)}
        onLoad={(next, label) => {
          setPack(next);
          setSourceLabel(label);
        }}
      />

      <PrintPocketCard card={pocket} />
    </div>
  );
}
