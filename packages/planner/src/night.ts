import * as AE from "astronomy-engine";
import { toHorizontal, type Site } from "@astrostm/astro/coords";
import { sunPosition } from "@astrostm/astro/sun";
import { lstDeg, julianDate } from "@astrostm/astro/time";

/** Time-sampled description of one night at one site (local solar noon → next noon). */
export interface Night {
  site: Site;
  start: Date;
  stepMin: number;
  n: number;
  times: Date[];
  lstDeg: Float64Array;
  sunAlt: Float64Array;
  moonAlt: Float64Array;
  moonRa: Float64Array;
  moonDec: Float64Array;
  /** Darkness weight: 1 in astronomical night, ramps to 0 at nautical twilight. */
  dark: Float64Array;
  /** Bright-object weight: 1 once the Sun is below −9°. */
  darkBright: Float64Array;
  moonIllum: number;     // 0–1 at local midnight
  moonPhaseAngle: number; // deg, 0 = full
  minSunAlt: number;
  astroDusk: Date | null;
  astroDawn: Date | null;
  /** True if the Sun gets below −18° at all (false ≈ 21 May – 23 Jul at 52°N). */
  astroNight: boolean;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The night that `now` belongs to: starts at the most recent local solar noon. */
export function nightStart(now: Date, lonDeg: number): Date {
  const day = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const noonOffset = (12 - lonDeg / 15) * 3600e3;
  let start = day + noonOffset;
  // Solar noon of today's UTC date is never more than 24 h before `now` for |lon| ≤ 180°,
  // so stepping back is the only correction ever needed.
  while (start > now.getTime()) start -= 864e5;
  return new Date(start);
}

export function buildNight(site: Site, now: Date, stepMin = 10): Night {
  const start = nightStart(now, site.lonDeg);
  const n = Math.round((24 * 60) / stepMin) + 1;
  const obs = new AE.Observer(site.latDeg, site.lonDeg, 0);
  const times: Date[] = [];
  const lst = new Float64Array(n), sunAlt = new Float64Array(n), moonAlt = new Float64Array(n);
  const moonRa = new Float64Array(n), moonDec = new Float64Array(n), dark = new Float64Array(n), darkBright = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const d = new Date(start.getTime() + i * stepMin * 60e3);
    times.push(d);
    lst[i] = lstDeg(julianDate(d), site.lonDeg);
    sunAlt[i] = toHorizontal(sunPosition(d), site, d).altDeg;
    const m = AE.Equator(AE.Body.Moon, d, obs, true, true);
    moonRa[i] = m.ra * 15;
    moonDec[i] = m.dec;
    moonAlt[i] = toHorizontal({ raDeg: moonRa[i]!, decDeg: moonDec[i]! }, site, d).altDeg;
    dark[i] = clamp01((-12 - sunAlt[i]!) / 6);
    darkBright[i] = sunAlt[i]! <= -9 ? 1 : 0;
  }
  const mid = new Date(start.getTime() + 12 * 3600e3);
  const illum = AE.Illumination(AE.Body.Moon, mid);
  let minSunAlt = 90, dusk: Date | null = null, dawn: Date | null = null;
  for (let i = 0; i < n; i++) {
    minSunAlt = Math.min(minSunAlt, sunAlt[i]!);
    if (sunAlt[i]! <= -18) { dusk ??= times[i]!; dawn = times[i]!; }
  }
  return {
    site, start, stepMin, n, times, lstDeg: lst, sunAlt, moonAlt, moonRa, moonDec, dark, darkBright,
    moonIllum: illum.phase_fraction, moonPhaseAngle: illum.phase_angle, minSunAlt,
    astroDusk: dusk, astroDawn: dawn, astroNight: dusk !== null,
  };
}

/** Moon phase name from astronomy-engine's phase longitude (0 new, 90 first quarter, 180 full, 270 last). */
export function moonPhaseName(date: Date): string {
  const p = AE.MoonPhase(date);
  const names = ["new Moon", "waxing crescent", "first quarter", "waxing gibbous", "full Moon", "waning gibbous", "last quarter", "waning crescent"];
  return names[Math.round(p / 45) % 8]!;
}
