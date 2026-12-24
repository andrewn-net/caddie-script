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
  onDateChange: (date: string) => void;
  onHourChange: (hour: number) => void;
  onOverrideChange: (override: ManualWindOverride) => void;
  onRefresh: () => void;
}

function WindArrow({ directionFromDeg }: { directionFromDeg: number }) {
  // Arrow points where the wind is going (FROM + 180).
  const toward = (directionFromDeg + 180) % 360;
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-12 w-12"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="22" fill="#f4f1e6" stroke="#d7d0bf" />
      <g transform={`rotate(${toward} 24 24)`}>
        <line
          x1="24"
          y1="34"
          x2="24"
          y2="12"
          stroke="#1b5c34"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path d="M24 8 l5 8 h-10 z" fill="#1b5c34" />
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
    <section className="rounded-2xl border border-[#d7d0bf] bg-[#fffdf7] p-4 shadow-sm">
      <h2 className="text-base font-semibold">Tee-time wind</h2>
      <p className="mt-1 text-sm text-[#4b5a50]">
        Hourly Open-Meteo forecast for this course. Direction is the way the
        wind comes FROM. Times use {timezone}.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <label className="text-sm font-medium">
          Date
          <input
            className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-3 py-2 text-sm"
            type="date"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
          />
        </label>
        <label className="text-sm font-medium">
          Hour
          <select
            className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-3 py-2 text-sm"
            value={hour}
            onChange={(event) => onHourChange(Number(event.target.value))}
          >
            {Array.from({ length: 24 }, (_, value) => (
              <option key={value} value={value}>
                {String(value).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex items-center gap-3 rounded-xl border border-[#d7d0bf] bg-white p-3">
        {active ? (
          <>
            <WindArrow directionFromDeg={active.windDirectionFromDeg} />
            <div className="text-sm">
              <p className="font-semibold">
                {active.windSpeedKmh.toFixed(0)} km/h from{" "}
                {compassLabel(active.windDirectionFromDeg)} (
                {Math.round(active.windDirectionFromDeg)}°)
              </p>
              <p className="text-[#4b5a50]">
                Gusts {active.windGustsKmh.toFixed(0)} km/h
                {active.precipitationProbability != null
                  ? ` · Rain ${Math.round(active.precipitationProbability)}%`
                  : ""}
                {override.enabled ? " · Manual override" : ""}
              </p>
            </div>
          </>
        ) : (
          <p className="text-sm text-[#4b5a50]">
            No forecast hour loaded. Use a manual override to keep planning
            offline.
          </p>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full bg-[#1b5c34] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          disabled={busy}
          onClick={onRefresh}
        >
          Refresh forecast
        </button>
      </div>
      {override.enabled ? (
        <p className="mt-2 text-sm text-[#4b5a50]">
          Manual override is active on the hole view.
          {status ? ` ${status}` : ""}
        </p>
      ) : status ? (
        <p className="mt-2 text-sm text-[#4b5a50]">{status}</p>
      ) : null}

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
        <label className="text-xs font-semibold text-[#4b5a50]">
          Speed km/h
          <input
            className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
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
        <label className="text-xs font-semibold text-[#4b5a50]">
          From °
          <input
            className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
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
        <label className="text-xs font-semibold text-[#4b5a50]">
          Gusts km/h
          <input
            className="mt-1 w-full rounded-lg border border-[#d7d0bf] bg-white px-2 py-1 text-sm text-[#1c2b22]"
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
