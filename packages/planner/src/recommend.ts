import { separationDeg } from "@astrostm/astro/angles";
import { horizonAltAt } from "@astrostm/astro/safety";
import type { Kind, Target } from "./catalog.js";
import type { Night } from "./night.js";
import { bortleToSqm, skyMag, skyWeight, surfaceBrightness } from "./sky.js";

export interface Equipment { apertureMm: number; focalMm: number; eyepiecesMm: number[]; afovDeg: number }
export const DISCOVERY_150P: Equipment = { apertureMm: 150, focalMm: 750, eyepiecesMm: [25, 10], afovDeg: 52 };

export interface RecommendOptions {
  equipment: Equipment;
  bortle: number;
  /** Minimum altitude for a sample to count (deg). */
  minAltDeg: number;
  /** Optional horizon mask [az, alt]. */
  horizon?: [number, number][];
  /** Optional cloud cover per night sample (0 clear … 1 overcast). */
  cloud?: ArrayLike<number>;
  /** Number of picks. */
  k: number;
  /** Object kinds to consider. */
  kinds: Kind[];
  /** Diversity: at most this many picks of one kind before the others get a turn. */
  maxPerKind: number;
}

export const DEFAULT_OPTIONS: RecommendOptions = {
  equipment: DISCOVERY_150P, bortle: 5, minAltDeg: 20, k: 8,
  kinds: ["galaxy", "nebula", "planetary", "cluster", "globular"],
  maxPerKind: 3,
};

export type Difficulty = "Easy" | "Moderate" | "Difficult" | "Too faint";

export interface Pick {
  target: Target;
  score: number;
  difficulty: Difficulty;
  best: { time: Date; altDeg: number; azDeg: number; direction: string };
  window: { from: Date; to: Date };
  eyepiece: { mm: number; magnification: number; fill: number };
  moonUpAtBest: boolean;
  moonSepDeg: number;
  /** Altitude (deg) at every night sample, for the altitude sparkline. */
  altSeries: Float64Array;
  why: string;
}

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
/** 8-point compass name for an azimuth (0 = N, 90 = E). */
export const compass = (azDeg: number) => COMPASS[Math.round((((azDeg % 360) + 360) % 360) / 45) % 8]!;

/**
 * Visual quality of a given altitude: low objects suffer from extinction, haze, light domes and
 * seeing well beyond the airmass term, so a 25° pass is worth much less than a 50° one.
 */
export const altitudeWeight = (altDeg: number, minAltDeg: number) => Math.min(1, 0.55 + (altDeg - minAltDeg) / 45);

const TYPE_WEIGHT: Record<Kind, number> = { star: 0, galaxy: 0.9, nebula: 0.9, planetary: 0.9, cluster: 1, globular: 1 };
const DIFF_WEIGHT: Record<Difficulty, number> = { Easy: 1, Moderate: 0.8, Difficult: 0.5, "Too faint": 0 };

/** Visual difficulty heuristic for a small telescope (v1; replaced by a contrast model later). */
export function difficulty(t: Target, bortle: number): Difficulty {
  const [maj, min] = t.sizeArcmin;
  const levels: Difficulty[] = ["Easy", "Moderate", "Difficult", "Too faint"];
  let i = t.mag <= 6.5 || (t.mag <= 9 && maj <= 5) ? 0 : t.mag <= 8.5 ? 1 : t.mag <= 10.5 ? 2 : 3;
  // Light spread thin (low surface brightness, e.g. M33) is much harder than the magnitude suggests,
  // and more so under a bright sky (the threshold follows the site's sky brightness).
  if (maj > 0 && surfaceBrightness(t.mag, maj, min) > bortleToSqm(bortle) + 2) i++;
  return levels[Math.min(i, 3)]!;
}

/** Pick the eyepiece that frames the object best; returns fill = object size / true field. */
export function bestEyepiece(t: Target, eq: Equipment) {
  const sizeDeg = t.sizeArcmin[0] / 60;
  let best = { mm: eq.eyepiecesMm[0]!, magnification: 0, fill: 0, fit: -1 };
  for (const mm of eq.eyepiecesMm) {
    const magnification = eq.focalMm / mm;
    const fill = sizeDeg / (eq.afovDeg / magnification);
    // Too small: needs magnification. Too big: still a showpiece (M31, M45), so only a gentle penalty.
    // Slight overfill (M45 at 1.06 fields) still looks fine while panning around.
    const fit = fill < 0.15 ? 0.5 + fill / 0.3 : fill <= 1.1 ? 1 : Math.max(0.75, 1.1 / fill);
    if (fit > best.fit) best = { mm, magnification, fill, fit };
  }
  return best;
}

const hhmm = (d: Date, tzOffsetMin: number) => new Date(d.getTime() + tzOffsetMin * 60e3).toISOString().slice(11, 16);

export function recommend(night: Night, targets: Target[], opts: Partial<RecommendOptions> = {}, tzOffsetMin = 0): Pick[] {
  const o = { ...DEFAULT_OPTIONS, ...opts };
  const { latDeg } = night.site;
  const sinLat = Math.sin(latDeg * Math.PI / 180), cosLat = Math.cos(latDeg * Math.PI / 180);
  const sqm = bortleToSqm(o.bortle);
  const dtH = night.stepMin / 60;
  const picks: Pick[] = [];

  for (const t of targets) {
    if (!o.kinds.includes(t.kind)) continue;
    if (90 - Math.abs(latDeg - t.decDeg) < o.minAltDeg) continue; // never high enough
    const diff = difficulty(t, o.bortle);
    if (diff === "Too faint") continue;
    const sb = surfaceBrightness(t.mag, Math.max(t.sizeArcmin[0], 0.5), Math.max(t.sizeArcmin[1], 0.5));
    const bright = t.mag <= 4.5; // visible in nautical twilight (M45, M44, M31, M42, Double Cluster)
    const moonTolerant = t.mag <= 6 || t.kind === "cluster" || t.kind === "globular";
    const sinDec = Math.sin(t.decDeg * Math.PI / 180), cosDec = Math.cos(t.decDeg * Math.PI / 180);
    const q = new Float64Array(night.n), altSeries = new Float64Array(night.n), azSeries = new Float64Array(night.n);
    let sum = 0, peak = 0, peakI = -1;
    for (let i = 0; i < night.n; i++) {
      const ha = (night.lstDeg[i]! - t.raDeg) * Math.PI / 180;
      const sinH = sinLat * sinDec + cosLat * cosDec * Math.cos(ha);
      const alt = Math.asin(sinH) * 180 / Math.PI;
      const az = (Math.atan2(-cosDec * Math.sin(ha), sinDec * cosLat - cosDec * sinLat * Math.cos(ha)) * 180 / Math.PI + 360) % 360;
      altSeries[i] = alt;
      azSeries[i] = az;
      const d = bright ? Math.max(night.dark[i]!, night.darkBright[i]!) : night.dark[i]!;
      if (d === 0) continue;
      if (alt < o.minAltDeg) continue;
      if (o.horizon?.length && alt < horizonAltAt(o.horizon, az)) continue;
      const sep = separationDeg(t.raDeg, t.decDeg, night.moonRa[i]!, night.moonDec[i]!);
      const sky = skyMag(sqm, night.moonPhaseAngle, sep, 90 - night.moonAlt[i]!, 90 - alt);
      const ext = 10 ** (-0.4 * 0.2 * (1 / Math.max(sinH, 0.1) - 1));
      const clear = o.cloud ? 1 - (o.cloud[i] ?? 0) : 1;
      // Bright objects and resolved star clusters shrug off moonlight much better than their average
      // surface brightness suggests (bright cores, individual stars) → softer contrast penalty.
      q[i] = d * skyWeight(sb, sky) ** (moonTolerant ? 0.5 : 1) * ext * clear * altitudeWeight(alt, o.minAltDeg);
      sum += q[i]!;
      if (q[i]! > peak) { peak = q[i]!; peakI = i; }
    }
    if (peakI < 0) continue;
    let a = peakI, b = peakI;
    while (a > 0 && q[a - 1]! >= 0.6 * peak) a--;
    while (b < night.n - 1 && q[b + 1]! >= 0.6 * peak) b++;
    const Q = (sum * dtH) / 4; // hours of good visibility / 4 h; soft-capped below
    const ep = bestEyepiece(t, o.equipment);
    const score = (1 - Math.exp(-3 * Q)) * ep.fit * DIFF_WEIGHT[diff] * (1 + 0.35 * t.fame) * TYPE_WEIGHT[t.kind];
    const bestTime = night.times[peakI]!;
    const bestAlt = altSeries[peakI]!, bestAz = azSeries[peakI]!, dir = compass(bestAz);
    const moonUp = night.moonAlt[peakI]! > 0;
    const moonSep = separationDeg(t.raDeg, t.decDeg, night.moonRa[peakI]!, night.moonDec[peakI]!);
    const moon = moonUp ? `Moon ${Math.round(night.moonIllum * 100)}% up, ${Math.round(moonSep)}° away` : "Moon below horizon";
    picks.push({
      target: t, score, difficulty: diff,
      best: { time: bestTime, altDeg: bestAlt, azDeg: bestAz, direction: dir },
      window: { from: night.times[a]!, to: night.times[b]! },
      eyepiece: { mm: ep.mm, magnification: ep.magnification, fill: ep.fill },
      moonUpAtBest: moonUp, moonSepDeg: moonSep, altSeries,
      why: `${diff} · best ${hhmm(bestTime, tzOffsetMin)} at ${Math.round(bestAlt)}° ${dir} · good ${hhmm(night.times[a]!, tzOffsetMin)}–${hhmm(night.times[b]!, tzOffsetMin)} · ${moon} · ${ep.mm} mm → ${Math.round(ep.magnification)}×`,
    });
  }
  picks.sort((x, y) => y.score - x.score);
  // Diversity re-rank: a list of five open clusters is a poor night plan. Over-quota picks drop
  // below the rest but stay in order, so nothing disappears when few kinds are visible.
  const count = new Map<Kind, number>(), first: Pick[] = [], rest: Pick[] = [];
  for (const p of picks) {
    const c = count.get(p.target.kind) ?? 0;
    (c < o.maxPerKind ? first : rest).push(p);
    count.set(p.target.kind, c + 1);
  }
  return [...first, ...rest].slice(0, o.k);
}
