import { asind, atan2d, cosd, norm180, norm360, sind } from "./angles.js";
import { centuries, julianDate, lstDeg } from "./time.js";

export interface Equatorial { raDeg: number; decDeg: number }
export interface Horizontal { azDeg: number; altDeg: number } // azimuth from north through east
export interface Site { latDeg: number; lonDeg: number } // east-positive longitude

/** Precess J2000 mean coordinates to the mean equinox of `jd` (IAU 1976, Meeus 21.2–21.4). */
export function precessFromJ2000(p: Equatorial, jd: number): Equatorial {
  const t = centuries(jd);
  const zeta = (2306.2181 * t + 0.30188 * t * t + 0.017998 * t ** 3) / 3600;
  const z = (2306.2181 * t + 1.09468 * t * t + 0.018203 * t ** 3) / 3600;
  const theta = (2004.3109 * t - 0.42665 * t * t - 0.041833 * t ** 3) / 3600;
  const a = cosd(p.decDeg) * sind(p.raDeg + zeta);
  const b = cosd(theta) * cosd(p.decDeg) * cosd(p.raDeg + zeta) - sind(theta) * sind(p.decDeg);
  const c = sind(theta) * cosd(p.decDeg) * cosd(p.raDeg + zeta) + cosd(theta) * sind(p.decDeg);
  return { raDeg: norm360(atan2d(a, b) + z), decDeg: asind(c) };
}

/** Hour angle (deg, −180..180] from RA. */
export function hourAngleDeg(raDeg: number, jd: number, site: Site): number {
  return norm180(lstDeg(jd, site.lonDeg) - raDeg);
}

/** Equatorial (of date) → horizontal, geometric (no refraction). */
export function toHorizontal(p: Equatorial, site: Site, date: Date): Horizontal {
  const h = hourAngleDeg(p.raDeg, julianDate(date), site);
  const alt = asind(sind(site.latDeg) * sind(p.decDeg) + cosd(site.latDeg) * cosd(p.decDeg) * cosd(h));
  const az = atan2d(-cosd(p.decDeg) * sind(h), sind(p.decDeg) * cosd(site.latDeg) - cosd(p.decDeg) * sind(site.latDeg) * cosd(h));
  return { azDeg: norm360(az), altDeg: alt };
}

/** Horizontal → equatorial (of date). Inverse of toHorizontal. */
export function toEquatorial(p: Horizontal, site: Site, date: Date): Equatorial {
  const dec = asind(sind(site.latDeg) * sind(p.altDeg) + cosd(site.latDeg) * cosd(p.altDeg) * cosd(p.azDeg));
  const h = atan2d(-cosd(p.altDeg) * sind(p.azDeg), sind(p.altDeg) * cosd(site.latDeg) - cosd(p.altDeg) * sind(site.latDeg) * cosd(p.azDeg));
  return { raDeg: norm360(lstDeg(julianDate(date), site.lonDeg) - h), decDeg: dec };
}

/**
 * Atmospheric refraction (deg) to add to a geometric altitude to get the apparent one
 * (Sæmundsson 1986, standard 10 °C / 1010 hPa). Clamped below −1° where it is meaningless.
 */
export function refractionDeg(geometricAltDeg: number): number {
  const h = Math.max(geometricAltDeg, -1);
  return 1.02 / Math.tan((h + 10.3 / (h + 5.11)) * (Math.PI / 180)) / 60;
}

export const apparentAltDeg = (geometricAltDeg: number) => geometricAltDeg + refractionDeg(geometricAltDeg);
