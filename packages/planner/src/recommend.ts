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
}

export const DEFAULT_OPTIONS: RecommendOptions = {
  equipment: DISCOVERY_150P, bortle: 5, minAltDeg: 20, k: 8,
  kinds: ["galaxy", "nebula", "planetary", "cluster", "globular"],
};

export type Difficulty = "Easy" | "Moderate" | "Difficult" | "Too faint";

export interface Pick {
  target: Target;
  score: number;
  difficulty: Difficulty;
  best: { time: Date; altDeg: number };
  window: { from: Date; to: Date };
  eyepiece: { mm: number; magnification: number; fill: number };
  moonUpAtBest: boolean;
  moonSepDeg: number;
  why: string;
}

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
    const fit = fill < 0.15 ? 0.5 + fill / 0.3 : fill <= 0.9 ? 1 : Math.max(0.75, 0.9 / fill);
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
    const q = new Float64Array(night.n);
    let sum = 0, peak = 0, peakI = -1;
    for (let i = 0; i < night.n; i++) {
      const d = bright ? Math.max(night.dark[i]!, night.darkBright[i]!) : night.dark[i]!;
      if (d === 0) continue;
      const ha = (night.lstDeg[i]! - t.raDeg) * Math.PI / 180;
      const sinH = sinLat * sinDec + cosLat * cosDec * Math.cos(ha);
      const alt = Math.asin(sinH) * 180 / Math.PI;
      if (alt < o.minAltDeg) continue;
      if (o.horizon?.length) {
        const az = (Math.atan2(-cosDec * Math.sin(ha), sinDec * cosLat - cosDec * sinLat * Math.cos(ha)) * 180 / Math.PI + 360) % 360;
        if (alt < horizonAltAt(o.horizon, az)) continue;
      }
      const sep = separationDeg(t.raDeg, t.decDeg, night.moonRa[i]!, night.moonDec[i]!);
      const sky = skyMag(sqm, night.moonPhaseAngle, sep, 90 - night.moonAlt[i]!, 90 - alt);
      const ext = 10 ** (-0.4 * 0.2 * (1 / Math.max(sinH, 0.1) - 1));
      const clear = o.cloud ? 1 - (o.cloud[i] ?? 0) : 1;
      // Bright objects and resolved star clusters shrug off moonlight much better than their average
      // surface brightness suggests (bright cores, individual stars) → softer contrast penalty.
      q[i] = d * skyWeight(sb, sky) ** (moonTolerant ? 0.5 : 1) * ext * clear;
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
    const ha = (night.lstDeg[peakI]! - t.raDeg) * Math.PI / 180;
    const bestAlt = Math.asin(sinLat * sinDec + cosLat * cosDec * Math.cos(ha)) * 180 / Math.PI;
    const moonUp = night.moonAlt[peakI]! > 0;
    const moonSep = separationDeg(t.raDeg, t.decDeg, night.moonRa[peakI]!, night.moonDec[peakI]!);
    const moon = moonUp ? `Moon ${Math.round(night.moonIllum * 100)}% up, ${Math.round(moonSep)}° away` : "Moon below horizon";
    picks.push({
      target: t, score, difficulty: diff,
      best: { time: bestTime, altDeg: bestAlt },
      window: { from: night.times[a]!, to: night.times[b]! },
      eyepiece: { mm: ep.mm, magnification: ep.magnification, fill: ep.fill },
      moonUpAtBest: moonUp, moonSepDeg: moonSep,
      why: `${diff} · best ${hhmm(bestTime, tzOffsetMin)} at ${Math.round(bestAlt)}° · good ${hhmm(night.times[a]!, tzOffsetMin)}–${hhmm(night.times[b]!, tzOffsetMin)} · ${moon} · ${ep.mm} mm → ${Math.round(ep.magnification)}×`,
    });
  }
  return picks.sort((x, y) => y.score - x.score).slice(0, o.k);
}
