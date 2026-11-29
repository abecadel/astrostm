import { norm360, separationDeg } from "./angles.js";
import { toHorizontal, type Equatorial, type Horizontal, type Site } from "./coords.js";
import { sunPosition } from "./sun.js";

export interface SafetyLimits {
  /** Refuse targets closer than this to the Sun while the Sun is up (deg). */
  sunExclusionDeg: number;
  /** Sun altitude above which the exclusion applies (deg; −6 = civil twilight). */
  sunUpAltDeg: number;
  /** Lowest allowed target altitude when no horizon mask point applies (deg). */
  minAltDeg: number;
  /** Highest allowed altitude (alt-az zenith keyhole), deg. */
  maxAltDeg: number;
  /** Optional horizon mask: [azDeg, altDeg] points, interpolated linearly, wrapping at 360. */
  horizon?: [number, number][];
}

export const DEFAULT_LIMITS: SafetyLimits = { sunExclusionDeg: 20, sunUpAltDeg: -6, minAltDeg: 10, maxAltDeg: 85 };

/** Horizon altitude at an azimuth from a mask (linear interpolation, wraps around north). */
export function horizonAltAt(mask: [number, number][], azDeg: number): number {
  const az = norm360(azDeg);
  // Conservative: several heights at the same azimuth (tree in front of a house) → keep the highest.
  const byAz = new Map<number, number>();
  for (const [a, h] of mask) byAz.set(norm360(a), Math.max(h, byAz.get(norm360(a)) ?? -90));
  const pts = [...byAz].sort((a, b) => a[0] - b[0]);
  const last = pts.at(-1)!, first = pts[0]!;
  // Pad with wrapped neighbours so every az in [0, 360) falls strictly inside some segment.
  const ext = [[last[0] - 360, last[1]], ...pts, [first[0] + 360, first[1]]] as const;
  const i = ext.findIndex((p) => az <= p[0]); // ≥ 1, because ext[0][0] < 0 ≤ az < 360 ≤ ext.at(-1)[0]
  const [a0, h0] = ext[i - 1]!, [a1, h1] = ext[i]!;
  return h0 + ((h1 - h0) * (az - a0)) / (a1 - a0);
}

export type Verdict = { ok: true; horizontal: Horizontal } | { ok: false; reason: string; horizontal: Horizontal };

/** Check whether a GoTo target is safe. The STM32 firmware enforces the same rules independently. */
export function checkTarget(target: Equatorial, site: Site, date: Date, limits: SafetyLimits = DEFAULT_LIMITS): Verdict {
  const horizontal = toHorizontal(target, site, date);
  const sun = sunPosition(date);
  const sunAlt = toHorizontal(sun, site, date).altDeg;
  const sep = separationDeg(target.raDeg, target.decDeg, sun.raDeg, sun.decDeg);
  if (sunAlt > limits.sunUpAltDeg && sep < limits.sunExclusionDeg) {
    return { ok: false, reason: `target is ${sep.toFixed(1)}° from the Sun (limit ${limits.sunExclusionDeg}°) — never point at the Sun without a solar filter`, horizontal };
  }
  const floor = limits.horizon?.length ? Math.max(limits.minAltDeg, horizonAltAt(limits.horizon, horizontal.azDeg)) : limits.minAltDeg;
  if (horizontal.altDeg < floor) return { ok: false, reason: `target is below the horizon limit (${horizontal.altDeg.toFixed(1)}° < ${floor.toFixed(1)}°)`, horizontal };
  if (horizontal.altDeg > limits.maxAltDeg) return { ok: false, reason: `target is too close to the zenith (${horizontal.altDeg.toFixed(1)}° > ${limits.maxAltDeg}°)`, horizontal };
  return { ok: true, horizontal };
}
