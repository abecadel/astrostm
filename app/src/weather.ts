import type { Night } from "@astrostm/planner/night";
import type { Site } from "@astrostm/astro/coords";

export interface CloudForecast {
  /** Cloud fraction per night sample (0 clear … 1 overcast). */
  perSample: Float64Array;
  /** Hourly effective cloud within the night window, for the strip. */
  hourly: { time: Date; cloud: number; rain: boolean }[];
}

export const OPEN_METEO = "https://api.open-meteo.com/v1/forecast";

/** Effective cloud for astronomy: low/mid block the view, high cloud mostly costs transparency. */
export const effectiveCloud = (low: number, mid: number, high: number) => Math.min(1, Math.max(low, mid) / 100 + (0.5 * high) / 100);

export function forecastUrl(site: Site): string {
  // Round coordinates before any outbound call (privacy; also improves caching).
  const q = new URLSearchParams({
    latitude: site.latDeg.toFixed(2), longitude: site.lonDeg.toFixed(2),
    hourly: "cloud_cover_low,cloud_cover_mid,cloud_cover_high,precipitation",
    forecast_days: "3", timezone: "GMT",
  });
  return `${OPEN_METEO}?${q}`;
}

interface OpenMeteoHourly { time: string[]; cloud_cover_low: number[]; cloud_cover_mid: number[]; cloud_cover_high: number[]; precipitation: number[] }

/** Map Open-Meteo hourly data onto a night grid. Returns null if the night isn't covered. */
export function cloudsForNight(h: OpenMeteoHourly, night: Night): CloudForecast | null {
  const hours = h.time.map((t) => Date.parse(`${t}:00Z`));
  const perSample = new Float64Array(night.n);
  let covered = 0;
  for (let i = 0; i < night.n; i++) {
    const t = night.times[i]!.getTime();
    const j = hours.findIndex((x) => Math.abs(x - t) <= 30 * 60e3);
    if (j < 0) continue;
    covered++;
    perSample[i] = h.precipitation[j]! > 0.1 ? 1 : effectiveCloud(h.cloud_cover_low[j]!, h.cloud_cover_mid[j]!, h.cloud_cover_high[j]!);
  }
  if (covered < night.n / 2) return null;
  const hourly = [];
  for (let j = 0; j < hours.length; j++) {
    const i = Math.round((hours[j]! - night.start.getTime()) / (night.stepMin * 60e3));
    if (i < 0 || i >= night.n || night.sunAlt[i]! > -6) continue;
    hourly.push({ time: new Date(hours[j]!), cloud: perSample[i]!, rain: h.precipitation[j]! > 0.1 });
  }
  return { perSample, hourly };
}

export async function fetchClouds(site: Site, night: Night, fetchFn: typeof fetch = fetch): Promise<CloudForecast | null> {
  try {
    const r = await fetchFn(forecastUrl(site));
    if (!r.ok) return null;
    const j = (await r.json()) as { hourly?: OpenMeteoHourly };
    return j.hourly ? cloudsForNight(j.hourly, night) : null;
  } catch {
    return null;
  }
}

export type Verdict = "Clear" | "Partly cloudy" | "Cloudy" | "Unknown";

/** Overall go/no-go from the mean clear fraction over dark hours. */
export function verdictFor(f: CloudForecast | null): { verdict: Verdict; clearPct: number } {
  if (!f || f.hourly.length === 0) return { verdict: "Unknown", clearPct: NaN };
  const clear = 1 - f.hourly.reduce((s, h) => s + h.cloud, 0) / f.hourly.length;
  const verdict: Verdict = clear >= 0.7 ? "Clear" : clear >= 0.4 ? "Partly cloudy" : "Cloudy";
  return { verdict, clearPct: Math.round(clear * 100) };
}
