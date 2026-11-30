/** Sky brightness helpers (V band, mag/arcsec² ↔ nanolamberts) and Krisciunas & Schaefer (1991) moonlight. */
const DEG = Math.PI / 180;

export const magToNL = (mag: number) => 34.08 * Math.exp(20.7233 - 0.92104 * mag);
export const nLToMag = (nl: number) => (20.7233 - Math.log(nl / 34.08)) / 0.92104;

/** Approximate zenith sky brightness for a Bortle class (common approximation). */
export function bortleToSqm(bortle: number): number {
  const table = [21.9, 21.9, 21.6, 21.3, 20.8, 20.3, 19.5, 18.9, 18.0, 18.0];
  return table[Math.min(9, Math.max(1, Math.round(bortle)))]!;
}

const airmass = (zDeg: number) => 1 / Math.sqrt(1 - 0.96 * Math.sin(zDeg * DEG) ** 2);

/**
 * Moonlight scattered towards a target, in nanolamberts.
 * phaseAngle: Moon phase angle (0 = full), rho: Moon–target separation, z*: zenith distances.
 */
export function moonlightNL(phaseAngleDeg: number, rhoDeg: number, zMoonDeg: number, zObjDeg: number, k = 0.2): number {
  if (zMoonDeg >= 90) return 0;
  const a = Math.abs(phaseAngleDeg);
  const iStar = 10 ** (-0.4 * (3.84 + 0.026 * a + 4e-9 * a ** 4));
  const f = 10 ** 5.36 * (1.06 + Math.cos(rhoDeg * DEG) ** 2) + 10 ** (6.15 - rhoDeg / 40);
  return f * iStar * 10 ** (-0.4 * k * airmass(zMoonDeg)) * (1 - 10 ** (-0.4 * k * airmass(Math.min(zObjDeg, 89))));
}

/** Sky brightness at a target (mag/arcsec²) given the dark-sky zenith value and the Moon. */
export function skyMag(darkSqm: number, phaseAngleDeg: number, rhoDeg: number, zMoonDeg: number, zObjDeg: number): number {
  return nLToMag(magToNL(darkSqm) + moonlightNL(phaseAngleDeg, rhoDeg, zMoonDeg, zObjDeg));
}

/** Mean surface brightness (mag/arcsec²) of an elliptical object from its magnitude and axes (arcmin). */
export function surfaceBrightness(mag: number, majArcmin: number, minArcmin: number): number {
  return mag + 2.5 * Math.log10((Math.PI / 4) * majArcmin * minArcmin * 3600);
}

/** Contrast weight in 0–1 (1 = sky as dark as a pristine site for this object). */
export function skyWeight(objSb: number, skySb: number, refSb = 21.9): number {
  const s = 10 ** (-0.4 * objSb), b = 10 ** (-0.4 * skySb), r = 10 ** (-0.4 * refSb);
  return Math.min(1, Math.sqrt((s + r) / (s + b)));
}
