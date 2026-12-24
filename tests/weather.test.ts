import { describe, expect, it, vi } from "vitest";
import {
  buildForecastUrl,
  fetchHourlyWind,
  hourStamp,
  parseOpenMeteoForecast,
  pickHourlyWind,
  weatherCacheId,
  zonedDateHour,
} from "../src/lib/weather";

const samplePayload = {
  latitude: -38.13708,
  longitude: 144.33961,
  timezone: "Australia/Melbourne",
  hourly: {
    time: ["2026-12-24T07:00", "2026-12-24T08:00"],
    wind_speed_10m: [19.5, 22.7],
    wind_direction_10m: [205, 199],
    wind_gusts_10m: [39.2, 46.4],
    precipitation_probability: [9, 8],
  },
};

describe("Open-Meteo weather client", () => {
  it("builds a CORS forecast URL with the required hourly fields", () => {
    const url = buildForecastUrl({
      latitude: -38.147,
      longitude: 144.318,
      date: "2026-12-24",
      timezone: "Australia/Melbourne",
    });
    expect(url).toContain("https://api.open-meteo.com/v1/forecast?");
    expect(url).toContain("wind_speed_10m");
    expect(url).toContain("wind_direction_10m");
    expect(url).toContain("wind_gusts_10m");
    expect(url).toContain("precipitation_probability");
    expect(url).toContain("wind_speed_unit=kmh");
    expect(url).toContain("timezone=Australia%2FMelbourne");
    expect(url).toContain("start_date=2026-12-24");
  });

  it("parses an hourly Open-Meteo payload", () => {
    const forecast = parseOpenMeteoForecast(samplePayload);
    expect(forecast.timezone).toBe("Australia/Melbourne");
    expect(forecast.hourly).toHaveLength(2);
    expect(forecast.hourly[1]).toEqual({
      time: "2026-12-24T08:00",
      windSpeedKmh: 22.7,
      windDirectionFromDeg: 199,
      windGustsKmh: 46.4,
      precipitationProbability: 8,
    });
    expect(pickHourlyWind(forecast, "2026-12-24", 8)?.windSpeedKmh).toBe(22.7);
    expect(hourStamp("2026-12-24", 8)).toBe("2026-12-24T08:00");
  });

  it("rejects a payload with mismatched hourly arrays", () => {
    expect(() =>
      parseOpenMeteoForecast({
        ...samplePayload,
        hourly: { ...samplePayload.hourly, wind_speed_10m: [19.5] },
      }),
    ).toThrow(/mismatched/);
  });

  it("reads the current date and hour in Australia/Melbourne", () => {
    const zoned = zonedDateHour(
      "Australia/Melbourne",
      new Date("2026-12-24T05:46:00Z"),
    );
    expect(zoned.date).toBe("2026-12-24");
    expect(zoned.hour).toBe(16);
  });

  it("rounds cache keys by lat/lon and date", () => {
    expect(weatherCacheId(-38.14697, 144.31768, "2026-12-24")).toBe(
      "-38.15,144.32:2026-12-24",
    );
  });

  it("fetches and parses a live-shaped response", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response(JSON.stringify(samplePayload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const result = await fetchHourlyWind({
      latitude: -38.147,
      longitude: 144.318,
      date: "2026-12-24",
      timezone: "Australia/Melbourne",
      useCache: false,
      fetchImpl,
    });
    expect(result.fromCache).toBe(false);
    expect(result.forecast.hourly[0]?.windDirectionFromDeg).toBe(205);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("surfaces fetch failures when no cache is available", async () => {
    const fetchImpl = vi.fn(async () => {
      return new Response("nope", { status: 503 });
    }) as unknown as typeof fetch;

    await expect(
      fetchHourlyWind({
        latitude: -38.147,
        longitude: 144.318,
        date: "2026-12-24",
        useCache: false,
        fetchImpl,
      }),
    ).rejects.toThrow(/unavailable/);
  });
});
