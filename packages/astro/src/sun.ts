import { asind, atan2d, cosd, norm360, sind } from "./angles.js";
import type { Equatorial } from "./coords.js";
import { centuries, julianDate } from "./time.js";

/** Apparent Sun position of date, low precision (Meeus ch. 25, ~0.01°). Used for Sun avoidance. */
export function sunPosition(date: Date): Equatorial {
  const t = centuries(julianDate(date));
  const l0 = norm360(280.46646 + 36000.76983 * t + 0.0003032 * t * t);
  const m = norm360(357.52911 + 35999.05029 * t - 0.0001537 * t * t);
  const c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * sind(m) + (0.019993 - 0.000101 * t) * sind(2 * m) + 0.000289 * sind(3 * m);
  const omega = 125.04 - 1934.136 * t;
  const lambda = l0 + c - 0.00569 - 0.00478 * sind(omega);
  const eps = 23 + (26 + (21.448 - 46.815 * t - 0.00059 * t * t + 0.001813 * t ** 3) / 60) / 60 + 0.00256 * cosd(omega);
  return {
    raDeg: norm360(atan2d(cosd(eps) * sind(lambda), cosd(lambda))),
    decDeg: asind(sind(eps) * sind(lambda)),
  };
}
