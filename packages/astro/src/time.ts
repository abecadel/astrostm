import { norm360 } from "./angles.js";

/** Julian Date (UTC treated as UT1; |UT1−UTC| < 0.9 s is irrelevant for pointing). */
export function julianDate(date: Date): number {
  return date.getTime() / 86400000 + 2440587.5;
}

/** Julian centuries since J2000.0. */
export const centuries = (jd: number) => (jd - 2451545.0) / 36525;

/** Greenwich mean sidereal time in degrees (IAU 1982, Meeus 12.4). */
export function gmstDeg(jd: number): number {
  const t = centuries(jd);
  return norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t - (t * t * t) / 38710000);
}

/** Local mean sidereal time in degrees; longitude east-positive. */
export function lstDeg(jd: number, lonDeg: number): number {
  return norm360(gmstDeg(jd) + lonDeg);
}
