import { buildNight } from "@astrostm/planner/night";
import { describe, expect, it, vi } from "vitest";
import { cloudsForNight, effectiveCloud, fetchClouds, forecastUrl, verdictFor } from "../src/weather.js";

const WARSAW = { latDeg: 52.2297, lonDeg: 21.0122 };
export const night = buildNight(WARSAW, new Date("2026-11-29T21:00:00Z"));

/** Open-Meteo-shaped hourly data covering the night, with a cloud level function. */
export function hourly(cloudAt: (h: Date) => [number, number, number], rainAt: (h: Date) => number = () => 0) {
  const time: string[] = [], low: number[] = [], mid: number[] = [], high: number[] = [], precipitation: number[] = [];
  for (let t = Date.UTC(2026, 10, 29, 0); t <= Date.UTC(2026, 11, 1, 0); t += 3600e3) {
    const d = new Date(t);
    time.push(d.toISOString().slice(0, 13) + ":00");
    const [l, m, hi] = cloudAt(d);
    low.push(l); mid.push(m); high.push(hi); precipitation.push(rainAt(d));
  }
  return { time, cloud_cover_low: low, cloud_cover_mid: mid, cloud_cover_high: high, precipitation };
}

describe("weather", () => {
  it("builds a rounded Open-Meteo URL", () => {
    const u = new URL(forecastUrl(WARSAW));
    expect(u.origin + u.pathname).toBe("https://api.open-meteo.com/v1/forecast");
    expect(u.searchParams.get("latitude")).toBe("52.23");
    expect(u.searchParams.get("longitude")).toBe("21.01");
    expect(u.searchParams.get("hourly")).toContain("cloud_cover_low");
  });

  it("effective cloud weights high cloud at half", () => {
    expect(effectiveCloud(0, 0, 0)).toBe(0);
    expect(effectiveCloud(20, 60, 40)).toBeCloseTo(0.8, 9);
    expect(effectiveCloud(100, 100, 100)).toBe(1);
  });

  it("maps hourly data onto the night and summarises it", () => {
    const cloudyFrom = Date.UTC(2026, 10, 29, 22); // clear evening, overcast from 22 UTC, rain at 03 UTC
    const f = cloudsForNight(hourly((d) => (d.getTime() < cloudyFrom ? [0, 0, 0] : [100, 0, 0]), (d) => (d.getUTCHours() === 3 ? 1 : 0)), night)!;
    expect(f.perSample).toHaveLength(night.n);
    expect(f.hourly.length).toBeGreaterThan(8);
    expect(f.hourly.every((h) => h.time.getTime() >= night.start.getTime())).toBe(true);
    expect(f.hourly.some((h) => h.rain)).toBe(true);
    const v = verdictFor(f);
    expect(v.verdict).toBe("Partly cloudy");
    expect(verdictFor(cloudsForNight(hourly(() => [0, 0, 0]), night)).verdict).toBe("Clear");
    expect(verdictFor(cloudsForNight(hourly(() => [90, 90, 90]), night))).toEqual({ verdict: "Cloudy", clearPct: 0 });
    expect(verdictFor(null)).toEqual({ verdict: "Unknown", clearPct: NaN });
    expect(verdictFor({ perSample: new Float64Array(), hourly: [] }).verdict).toBe("Unknown");
  });

  it("returns null when the forecast doesn't cover the night", () => {
    const old = hourly(() => [0, 0, 0]);
    const shifted = { ...old, time: old.time.map((t) => t.replace("2026-11", "2025-11")) };
    expect(cloudsForNight(shifted, night)).toBeNull();
  });

  it("fetchClouds handles success, HTTP errors, bad JSON and network failures", async () => {
    const ok = vi.fn(async () => ({ ok: true, json: async () => ({ hourly: hourly(() => [0, 0, 0]) }) }));
    expect((await fetchClouds(WARSAW, night, ok as unknown as typeof fetch))!.hourly.length).toBeGreaterThan(0);
    const bad = vi.fn(async () => ({ ok: false, json: async () => ({}) }));
    expect(await fetchClouds(WARSAW, night, bad as unknown as typeof fetch)).toBeNull();
    const empty = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    expect(await fetchClouds(WARSAW, night, empty as unknown as typeof fetch)).toBeNull();
    const boom = vi.fn(async () => { throw new TypeError("offline"); });
    expect(await fetchClouds(WARSAW, night, boom as unknown as typeof fetch)).toBeNull();
  });
});
