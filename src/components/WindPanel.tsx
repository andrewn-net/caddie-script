import { compassLabel } from "../lib/physics";
import type { HourlyWind, ManualWindOverride } from "../lib/weather";

interface WindPanelProps {
  date: string;
  hour: number;
  forecastHour: HourlyWind | null;
  override: ManualWindOverride;
  status: string;
  busy: boolean;
  timezone: string;
  fromCache: boolean;
  onDateChange: (date: string) => void;
  onHourChange: (hour: number) => void;
  onOverrideChange: (override: ManualWindOverride) => void;
  onRefresh: () => void;
}

function WindArrow({ directionFromDeg }: { directionFromDeg: number }) {
  const toward = (directionFromDeg + 180) % 360;
  return (
    <svg viewBox="0 0 72 72" className="h-16 w-16" aria-hidden="true">
      <circle cx="36" cy="36" r="32" fill="#f6f4ee" stroke="#c9d1c4" />
      <text x="36" y="14" textAnchor="middle" fontSize="8" fill="#4d5c52">
        N
      </text>
      <g transform={`rotate(${toward} 36 36)`}>
        <line
          x1="36"
          y1="52"
          x2="36"
          y2="20"
          stroke="#134e32"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path d="M36 14 l6 10 h-12 z" fill="#134e32" />
      </g>
    </svg>
  );
}

export function WindPanel({
  date,
  hour,
  forecastHour,
  override,
  status,
  busy,
  timezone,
  fromCache,
  onDateChange,
  onHourChange,
  onOverrideChange,
  onRefresh,
}: WindPanelProps) {
  const active = override.enabled
    ? {
        windSpeedKmh: override.speedKmh,
        windDirectionFromDeg: override.directionFromDeg,
        windGustsKmh: override.gustsKmh,
        precipitationProbability: forecastHour?.precipitationProbability ?? null,
      }
    : forecastHour;

  return (
    <section className="panel-card">
      <h2>Tee-time wind</h2>
      <p className="helper-note mt-1">
        Hourly Open-Meteo forecast for this course. Direction is the way the wind
        comes FROM. Times use {timezone}.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="field">
          Date
          <input
            type="date"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
          />
        </label>
        <label className="field">
          Hour
          <input
            type="range"
            min={0}
            max={23}
            value={hour}
            onChange={(event) => onHourChange(Number(event.target.value))}
          />
          <span className="tabular-nums text-sm text-[#111a15]">
            {String(hour).padStart(2, "0")}:00
          </span>
        </label>
      </div>
      <p className="helper-note mt-2">
        Live Open-Meteo forecasts cover up to 16 days ahead; beyond that, use
        manual wind.
      </p>

      <div className="wind-compass">
        {active ? (
          <>
            <WindArrow directionFromDeg={active.windDirectionFromDeg} />
            <div>
              <p className="m-0 text-base font-bold tabular-nums">
                {active.windSpeedKmh.toFixed(0)} km/h from{" "}
                {compassLabel(active.windDirectionFromDeg)} (
                {Math.round(active.windDirectionFromDeg)}°)
              </p>
              <p className="muted mt-1">
                Gusts {active.windGustsKmh.toFixed(0)} km/h
                {active.precipitationProbability != null
                  ? ` · Rain ${Math.round(active.precipitationProbability)}%`
                  : ""}
                {override.enabled ? " · Manual override" : ""}
              </p>
            </div>
          </>
        ) : (
          <p className="muted">
            No forecast hour loaded. Use a manual override to keep planning
            offline.
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="primary-btn"
          disabled={busy}
          onClick={onRefresh}
        >
          Refresh forecast
        </button>
        <span className="offline-pill">
          {fromCache ? "Offline cache" : "Live / last fetch"}
        </span>
      </div>
      {status ? <p className="muted mt-2">{status}</p> : null}

      <label className="mt-4 flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={override.enabled}
          onChange={(event) =>
            onOverrideChange({ ...override, enabled: event.target.checked })
          }
        />
        Manual wind override
      </label>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <label className="field">
          Speed km/h
          <input
            inputMode="decimal"
            value={override.speedKmh}
            disabled={!override.enabled}
            onChange={(event) =>
              onOverrideChange({
                ...override,
                speedKmh: Number(event.target.value) || 0,
              })
            }
          />
        </label>
        <label className="field">
          From °
          <input
            inputMode="decimal"
            value={override.directionFromDeg}
            disabled={!override.enabled}
            onChange={(event) =>
              onOverrideChange({
                ...override,
                directionFromDeg: Number(event.target.value) || 0,
              })
            }
          />
        </label>
        <label className="field">
          Gusts km/h
          <input
            inputMode="decimal"
            value={override.gustsKmh}
            disabled={!override.enabled}
            onChange={(event) =>
              onOverrideChange({
                ...override,
                gustsKmh: Number(event.target.value) || 0,
              })
            }
          />
        </label>
      </div>
    </section>
  );
}
