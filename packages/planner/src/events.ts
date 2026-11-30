import * as AE from "astronomy-engine";
import { toHorizontal } from "@astrostm/astro/coords";
import type { Night } from "./night.js";

export interface PlanetView { name: string; mag: number; best: Date; altDeg: number }

const PLANETS: [string, AE.Body][] = [
  ["Mercury", AE.Body.Mercury], ["Venus", AE.Body.Venus], ["Mars", AE.Body.Mars],
  ["Jupiter", AE.Body.Jupiter], ["Saturn", AE.Body.Saturn], ["Uranus", AE.Body.Uranus], ["Neptune", AE.Body.Neptune],
];

/** Planets that are above `minAltDeg` while the Sun is below −6° (civil twilight end), best moment first. */
export function visiblePlanets(night: Night, minAltDeg = 10, everyN = 3): PlanetView[] {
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
  return out.sort((a, b) => a.mag - b.mag);
}
