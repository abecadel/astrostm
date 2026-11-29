import { cosd, norm180, norm360, sind, tand } from "./angles.js";
import type { Horizontal } from "./coords.js";

/**
 * Alt-az pointing model (TPoint-style terms, degrees). Maps the true sky direction to the
 * direction the mount's encoders must read:
 *
 *   azEnc  = az  + IA + CA·sec(alt) + NPAE·tan(alt) + (AN·sin az + AW·cos az)·tan(alt)
 *   altEnc = alt + IE + AN·cos az − AW·sin az
 *
 * IA/IE: index (zero-point) errors · CA: collimation (tube not ⟂ to alt axis) ·
 * NPAE: axes not perpendicular · AN/AW: azimuth axis tilted north / west ("not level").
 * Linear in the terms, so it is fitted exactly by linear least squares.
 */
export interface AltAzModel { IA: number; IE: number; CA: number; NPAE: number; AN: number; AW: number }
export const TERMS = ["IA", "IE", "CA", "NPAE", "AN", "AW"] as const;
export const ZERO_MODEL: AltAzModel = { IA: 0, IE: 0, CA: 0, NPAE: 0, AN: 0, AW: 0 };

/** Model must not be evaluated this close to the zenith (sec/tan blow up). */
export const MAX_MODEL_ALT = 87;

export function applyModel(m: AltAzModel, sky: Horizontal): Horizontal {
  const { azDeg: az, altDeg: alt } = sky;
  if (Math.abs(alt) > MAX_MODEL_ALT) throw new RangeError(`altitude ${alt.toFixed(2)}° too close to the zenith for the model`);
  const t = tand(alt);
  return {
    azDeg: norm360(az + m.IA + m.CA / cosd(alt) + m.NPAE * t + (m.AN * sind(az) + m.AW * cosd(az)) * t),
    altDeg: alt + m.IE + m.AN * cosd(az) - m.AW * sind(az),
  };
}

/** Inverse of applyModel by fixed-point iteration (terms are small, converges in a few steps). */
export function removeModel(m: AltAzModel, enc: Horizontal, iterations = 20): Horizontal {
  let sky = { ...enc };
  for (let i = 0; i < iterations; i++) {
    const p = applyModel(m, sky);
    sky = { azDeg: norm360(sky.azDeg - norm180(p.azDeg - enc.azDeg)), altDeg: sky.altDeg - (p.altDeg - enc.altDeg) };
  }
  return sky;
}

/** Design-matrix rows for one observation: [d azEnc / d term], [d altEnc / d term]. */
function rows({ azDeg: az, altDeg: alt }: Horizontal): [number[], number[]] {
  const t = tand(alt);
  return [
    [1, 0, 1 / cosd(alt), t, sind(az) * t, cosd(az) * t],
    [0, 1, 0, 0, cosd(az), -sind(az)],
  ];
}

/** Solve A x = b (square, Gaussian elimination with partial pivoting). Throws if singular. */
export function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]!]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    if (Math.abs(M[p]![c]!) < 1e-12) throw new Error("singular system: points do not constrain all model terms");
    [M[c], M[p]] = [M[p]!, M[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r]![c]! / M[c]![c]!;
      for (let k = c; k <= n; k++) M[r]![k]! -= f * M[c]![k]!;
    }
  }
  return M.map((r, i) => r[n]! / r[i]!);
}

export interface Observation { sky: Horizontal; enc: Horizontal } // true direction (plate solve) vs encoder reading
export interface FitResult {
  model: AltAzModel;
  /** On-sky residual per point (arcmin), including the cos(alt) factor for azimuth. */
  residualsArcmin: number[];
  rmsArcmin: number;
}

/**
 * Least-squares fit. `terms` selects which terms to solve for (others fixed at 0); needs at
 * least as many equations (2 per point) as terms. 3 points fit all 6 terms exactly; 5–6 points
 * give redundancy for outlier rejection.
 */
export function fitModel(obs: Observation[], terms: readonly (typeof TERMS)[number][] = TERMS): FitResult {
  if (2 * obs.length < terms.length) throw new Error(`need at least ${Math.ceil(terms.length / 2)} points for ${terms.length} terms`);
  const idx = terms.map((t) => TERMS.indexOf(t));
  const k = idx.length;
  const AtA = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const Atb = new Array<number>(k).fill(0);
  for (const o of obs) {
    const [ra, rb] = rows(o.sky);
    const resid = [norm180(o.enc.azDeg - o.sky.azDeg), o.enc.altDeg - o.sky.altDeg];
    [ra, rb].forEach((row, j) => {
      const r = idx.map((i) => row[i]!);
      for (let a = 0; a < k; a++) {
        Atb[a]! += r[a]! * resid[j]!;
        for (let b = 0; b < k; b++) AtA[a]![b]! += r[a]! * r[b]!;
      }
    });
  }
  const x = solve(AtA, Atb);
  const model: AltAzModel = { ...ZERO_MODEL };
  terms.forEach((t, i) => (model[t] = x[i]!));
  const residualsArcmin = obs.map((o) => {
    const p = applyModel(model, o.sky);
    const dAz = norm180(p.azDeg - o.enc.azDeg) * cosd(o.sky.altDeg);
    return Math.hypot(dAz, p.altDeg - o.enc.altDeg) * 60;
  });
  const rmsArcmin = Math.sqrt(residualsArcmin.reduce((s, r) => s + r * r, 0) / residualsArcmin.length);
  return { model, residualsArcmin, rmsArcmin };
}

/** Human-readable leveling advice from AN/AW (azimuth-axis tilt). */
export function levelAdvice(m: AltAzModel): string {
  const tilt = Math.hypot(m.AN, m.AW);
  if (tilt < 0.05) return "mount is level (< 0.05°)";
  // AN > 0: axis tilted towards north ⇒ the north side is low. AW > 0: tilted west ⇒ west side low.
  const lowAz = norm360(Math.atan2(-m.AW, m.AN) * (180 / Math.PI));
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return `tripod is ${tilt.toFixed(2)}° low toward ${names[Math.round(lowAz / 45) % 8]}`;
}
