import * as AE from "astronomy-engine";
import { toHorizontal } from "@astrostm/astro/coords";
import type { Night } from "./night.js";

export interface PlanetView { name: string; mag: number; best: Date; altDeg: number }

const PLANETS: [string, AE.Body][] = [
  ["Mercury", AE.Body.Mercury], ["Venus", AE.Body.Venus], ["Mars", AE.Body.Mars],
  ["Jupiter", AE.Body.Jupiter], ["Saturn", AE.Body.Saturn], ["Uranus", AE.Body.Uranus], ["Neptune", AE.Body.Neptune],
];

/**
 * Planets above `minAltDeg` while the Sun is below −6° (civil twilight end), brightest first.
 * Planets fainter than `maxMag` (Neptune ≈ 7.8) are left out: a grey dot isn't a "tonight" pick.
 */
export function visiblePlanets(night: Night, minAltDeg = 10, everyN = 3, maxMag = 6.5): PlanetView[] {
  const obs = new AE.Observer(night.site.latDeg, night.site.lonDeg, 0);
  const out: PlanetView[] = [];
  for (const [name, body] of PLANETS) {
    let best: PlanetView | null = null;
    for (let i = 0; i < night.n; i += everyN) {
      if (night.sunAlt[i]! > -6) continue;
      const d = night.times[i]!;
      const eq = AE.Equator(body, d, obs, true, true);
      const alt = toHorizontal({ raDeg: eq.ra * 15, decDeg: eq.dec }, night.site, d).altDeg;
      if (alt >= minAltDeg && (!best || alt > best.altDeg)) best = { name, mag: 0, best: d, altDeg: alt };
    }
    if (best) out.push({ ...best, mag: AE.Illumination(body, best.best).mag });
  }
  return out.filter((p) => p.mag <= maxMag).sort((a, b) => a.mag - b.mag);
}

export type EventKind = "moon" | "meteors" | "conjunction" | "opposition" | "eclipse";
export interface SkyEvent {
  date: Date;
  kind: EventKind;
  title: string;
  detail: string;
  /** False when the event happens but cannot be seen from the site (e.g. eclipse with the Moon down). */
  visible: boolean;
}

/**
 * Major meteor showers by the solar longitude of their peak (IMO working list), so the date is
 * computed for any year instead of hard-coded. ZHR = ideal-sky hourly rate at the peak.
 */
export const SHOWERS = [
  { name: "Quadrantids", lon: 283.15, zhr: 80 },
  { name: "Lyrids", lon: 32.32, zhr: 18 },
  { name: "Eta Aquariids", lon: 45.5, zhr: 50 },
  { name: "Perseids", lon: 140.0, zhr: 100 },
  { name: "Orionids", lon: 208.0, zhr: 20 },
  { name: "Leonids", lon: 235.27, zhr: 15 },
  { name: "Geminids", lon: 262.2, zhr: 150 },
  { name: "Ursids", lon: 270.7, zhr: 10 },
] as const;

const QUARTERS = ["New Moon", "First quarter", "Full Moon", "Last quarter"];
const BRIGHT: [string, AE.Body][] = [["Venus", AE.Body.Venus], ["Mars", AE.Body.Mars], ["Jupiter", AE.Body.Jupiter], ["Saturn", AE.Body.Saturn]];
const pct = (x: number) => `${Math.round(x * 100)}%`;

/** Events between `from` and `from + days`, in date order. */
export function upcomingEvents(site: { latDeg: number; lonDeg: number }, from: Date, days = 45): SkyEvent[] {
  const obs = new AE.Observer(site.latDeg, site.lonDeg, 0);
  const end = from.getTime() + days * 864e5;
  const out: SkyEvent[] = [];
  const inRange = (d: Date) => d.getTime() >= from.getTime() && d.getTime() < end;
  const sunAltAt = (d: Date) => AE.Horizon(d, obs, ...((e) => [e.ra, e.dec] as const)(AE.Equator(AE.Body.Sun, d, obs, true, true)), "normal").altitude;
  const moonAltAt = (d: Date) => AE.Horizon(d, obs, ...((e) => [e.ra, e.dec] as const)(AE.Equator(AE.Body.Moon, d, obs, true, true)), "normal").altitude;

  for (let q = AE.SearchMoonQuarter(from); q.time.date.getTime() < end; q = AE.NextMoonQuarter(q)) {
    const tip = ["darkest skies — best for galaxies and nebulae", "Moon sets around midnight", "deep-sky washed out; Moon and planets instead", "dark evenings return"][q.quarter]!;
    out.push({ date: q.time.date, kind: "moon", title: QUARTERS[q.quarter]!, detail: tip, visible: true });
  }

  for (const s of SHOWERS) {
    const peak = AE.SearchSunLongitude(s.lon, from, days);
    if (!peak) continue;
    const illum = AE.Illumination(AE.Body.Moon, peak.date).phase_fraction;
    const moon = illum < 0.35 ? `Moon ${pct(illum)} lit — good year` : `Moon ${pct(illum)} lit — fewer faint meteors`;
    out.push({ date: peak.date, kind: "meteors", title: `${s.name} peak`, detail: `up to ~${s.zhr}/h under ideal skies · ${moon} · watch after midnight, no telescope needed`, visible: true });
  }

  // Moon–planet pairings closer than 4°: sample every 3 h, keep local minima.
  for (const [name, body] of BRIGHT) {
    let prev = Infinity, falling = false;
    for (let t = from.getTime(); t < end; t += 3 * 3600e3) {
      const d = new Date(t);
      const sep = separation(body, d);
      if (sep > prev && falling && prev < 4) {
        const at = new Date(t - 3 * 3600e3);
        // Seen from the site? Look for a dark-sky moment with the Moon up within ±12 h of closest approach.
        let when: Date | null = null;
        for (let h = -12; h <= 12 && !when; h++) {
          const d2 = new Date(Math.max(at.getTime() + h * 3600e3, from.getTime()));
          if (sunAltAt(d2) < -6 && moonAltAt(d2) > 5) when = d2;
        }
        out.push({
          date: when ?? at, kind: "conjunction", title: `Moon near ${name}`,
          detail: when ? `about ${prev.toFixed(1)}° apart — nice in binoculars or a low-power eyepiece` : "close in daylight or below your horizon",
          visible: when !== null,
        });
      }
      falling = sep < prev;
      prev = sep;
    }
  }

  for (const [name, body] of BRIGHT.slice(1)) {
    const opp = AE.SearchRelativeLongitude(body, 0, from);
    if (inRange(opp.date)) out.push({ date: opp.date, kind: "opposition", title: `${name} at opposition`, detail: "closest and brightest of the year, up all night", visible: true });
  }

  const lunar = AE.SearchLunarEclipse(from);
  if (inRange(lunar.peak.date)) {
    const up = moonAltAt(lunar.peak.date) > 0;
    out.push({ date: lunar.peak.date, kind: "eclipse", title: `${lunar.kind[0]!.toUpperCase()}${lunar.kind.slice(1)} lunar eclipse`, detail: up ? (lunar.kind === "penumbral" ? "subtle shading on the Moon" : "visible from your site") : "Moon below your horizon at mid-eclipse", visible: up });
  }
  const solar = AE.SearchLocalSolarEclipse(from, obs);
  if (inRange(solar.peak.time.date)) {
    out.push({
      date: solar.peak.time.date, kind: "eclipse", title: `${solar.kind[0]!.toUpperCase()}${solar.kind.slice(1)} solar eclipse`,
      detail: `${pct(solar.obscuration)} of the Sun covered, Sun ${Math.round(solar.peak.altitude)}° up at maximum — look ONLY through a certified solar filter`,
      visible: solar.peak.altitude > 0,
    });
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime());
}

function separation(body: AE.Body, d: Date): number {
  const m = AE.GeoVector(AE.Body.Moon, d, true), p = AE.GeoVector(body, d, true);
  return AE.AngleBetween(m, p);
}
