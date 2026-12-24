import {
  loadWeatherCache,
  saveWeatherCache,
} from "./storage";

export const OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
export const QUEENS_PARK_TIMEZONE = "Australia/Melbourne";
export const QUEENS_PARK_LAT = -38.14697;
export const QUEENS_PARK_LON = 144.31768;

export const OPEN_METEO_HOURLY_FIELDS = [
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "precipitation_probability",
] as const;

export interface HourlyWind {
  /** Local ISO timestamp from Open-Meteo, e.g. 2026-12-24T08:00. */
  time: string;
  windSpeedKmh: number;
  /** Meteorological FROM direction, 0° = north. */
  windDirectionFromDeg: number;
  windGustsKmh: number;
  precipitationProbability: number;
}

export interface WindForecast {
  latitude: number;
  longitude: number;
  timezone: string;
  hourly: HourlyWind[];
}

export interface ManualWindOverride {
  enabled: boolean;
  speedKmh: number;
  directionFromDeg: number;
  gustsKmh: number;
}

export interface FetchWindOptions {
  latitude: number;
  longitude: number;
  date: string;
  timezone?: string;
  useCache?: boolean;
  fetchImpl?: typeof fetch;
}

export interface FetchWindResult {
  forecast: WindForecast;
  fromCache: boolean;
}

export const DEFAULT_MANUAL_WIND: ManualWindOverride = {
  enabled: false,
  speedKmh: 15,
  directionFromDeg: 180,
  gustsKmh: 22,
};

export function roundCoord(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function weatherCacheId(
  latitude: number,
  longitude: number,
  date: string,
): string {
  return `${roundCoord(latitude).toFixed(2)},${roundCoord(longitude).toFixed(2)}:${date}`;
}

export function isQueensPark(latitude: number, longitude: number): boolean {
  return (
    Math.abs(latitude - QUEENS_PARK_LAT) < 0.05 &&
    Math.abs(longitude - QUEENS_PARK_LON) < 0.05
  );
}

export function defaultTimezoneFor(latitude: number, longitude: number): string {
  return isQueensPark(latitude, longitude) ? QUEENS_PARK_TIMEZONE : "auto";
}

export function buildForecastUrl(options: {
  latitude: number;
  longitude: number;
  date: string;
  timezone?: string;
}): string {
  const params = new URLSearchParams({
    latitude: String(options.latitude),
    longitude: String(options.longitude),
    hourly: OPEN_METEO_HOURLY_FIELDS.join(","),
    wind_speed_unit: "kmh",
    timezone: options.timezone ?? "auto",
    start_date: options.date,
    end_date: options.date,
  });
  return `${OPEN_METEO_FORECAST_URL}?${params.toString()}`;
}

function asNumberArray(value: unknown, field: string): number[] {
  if (!Array.isArray(value)) {
    throw new Error(`Open-Meteo payload missing hourly.${field}`);
  }
  return value.map((item, index) => {
    const n = typeof item === "number" ? item : Number(item);
    if (!Number.isFinite(n)) {
      throw new Error(`Open-Meteo hourly.${field}[${index}] is not a number`);
    }
    return n;
  });
}

function asTimeArray(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error("Open-Meteo payload missing hourly.time");
  }
  return value as string[];
}

export function parseOpenMeteoForecast(payload: unknown): WindForecast {
  if (!payload || typeof payload !== "object") {
    throw new Error("Open-Meteo payload is not an object");
  }
  const body = payload as {
    latitude?: unknown;
    longitude?: unknown;
    timezone?: unknown;
    hourly?: {
      time?: unknown;
      wind_speed_10m?: unknown;
      wind_direction_10m?: unknown;
      wind_gusts_10m?: unknown;
      precipitation_probability?: unknown;
    };
  };
  if (!body.hourly || typeof body.hourly !== "object") {
    throw new Error("Open-Meteo payload missing hourly block");
  }

  const time = asTimeArray(body.hourly.time);
  const speed = asNumberArray(body.hourly.wind_speed_10m, "wind_speed_10m");
  const direction = asNumberArray(
    body.hourly.wind_direction_10m,
    "wind_direction_10m",
  );
  const gusts = asNumberArray(body.hourly.wind_gusts_10m, "wind_gusts_10m");
  const rain = asNumberArray(
    body.hourly.precipitation_probability,
    "precipitation_probability",
  );

  const length = time.length;
  if (
    speed.length !== length ||
    direction.length !== length ||
    gusts.length !== length ||
    rain.length !== length
  ) {
    throw new Error("Open-Meteo hourly arrays have mismatched lengths");
  }

  const hourly: HourlyWind[] = time.map((stamp, index) => ({
    time: stamp,
    windSpeedKmh: speed[index],
    windDirectionFromDeg: direction[index],
    windGustsKmh: gusts[index],
    precipitationProbability: rain[index],
  }));

  return {
    latitude: typeof body.latitude === "number" ? body.latitude : 0,
    longitude: typeof body.longitude === "number" ? body.longitude : 0,
    timezone: typeof body.timezone === "string" ? body.timezone : "auto",
    hourly,
  };
}

export function hourStamp(date: string, hour: number): string {
  const padded = String(Math.min(23, Math.max(0, Math.trunc(hour)))).padStart(
    2,
    "0",
  );
  return `${date}T${padded}:00`;
}

export function pickHourlyWind(
  forecast: WindForecast,
  date: string,
  hour: number,
): HourlyWind | null {
  const stamp = hourStamp(date, hour);
  return forecast.hourly.find((item) => item.time === stamp) ?? null;
}

export function isWindForecast(value: unknown): value is WindForecast {
  try {
    const parsed = parseOpenMeteoForecast({
      latitude: (value as WindForecast).latitude,
      longitude: (value as WindForecast).longitude,
      timezone: (value as WindForecast).timezone,
      hourly: {
        time: (value as WindForecast).hourly?.map((item) => item.time),
        wind_speed_10m: (value as WindForecast).hourly?.map(
          (item) => item.windSpeedKmh,
        ),
        wind_direction_10m: (value as WindForecast).hourly?.map(
          (item) => item.windDirectionFromDeg,
        ),
        wind_gusts_10m: (value as WindForecast).hourly?.map(
          (item) => item.windGustsKmh,
        ),
        precipitation_probability: (value as WindForecast).hourly?.map(
          (item) => item.precipitationProbability,
        ),
      },
    });
    return parsed.hourly.length > 0;
  } catch {
    return false;
  }
}

export async function fetchHourlyWind(
  options: FetchWindOptions,
): Promise<FetchWindResult> {
  const cacheId = weatherCacheId(options.latitude, options.longitude, options.date);
  if (options.useCache !== false) {
    const cached = loadWeatherCache(cacheId);
    if (isWindForecast(cached)) {
      return { forecast: cached, fromCache: true };
    }
  }

  const timezone =
    options.timezone ??
    defaultTimezoneFor(options.latitude, options.longitude);
  const url = buildForecastUrl({
    latitude: options.latitude,
    longitude: options.longitude,
    date: options.date,
    timezone,
  });
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const response = await fetchImpl(url);
    if (!response.ok) {
      throw new Error(`Open-Meteo returned HTTP ${response.status}`);
    }
    const payload: unknown = await response.json();
    const forecast = parseOpenMeteoForecast(payload);
    saveWeatherCache(cacheId, forecast);
    return { forecast, fromCache: false };
  } catch (error) {
    const cached = loadWeatherCache(cacheId);
    if (isWindForecast(cached)) {
      return { forecast: cached, fromCache: true };
    }
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Wind forecast unavailable: ${message}`);
  }
}

export function localDateIso(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Current calendar date and hour in an IANA timezone, for tee-time defaults. */
export function zonedDateHour(
  timeZone: string,
  now = new Date(),
): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    date: `${lookup.year}-${lookup.month}-${lookup.day}`,
    hour: Number(lookup.hour),
  };
}
