import * as AE from "astronomy-engine";
import { describe, expect, it } from "vitest";
import {
  apparentAltDeg, applyModel, checkTarget, DEFAULT_LIMITS, fitModel, gmstDeg, horizonAltAt, hourAngleDeg, julianDate,
  levelAdvice, lstDeg, norm180, norm360, precessFromJ2000, refractionDeg, removeModel, separationDeg, solve, sunPosition,
  toEquatorial, toHorizontal, ZERO_MODEL, type AltAzModel, type Observation,
} from "./index.js";

const site = { latDeg: 52.23, lonDeg: 21.01 }; // Warsaw
const observer = new AE.Observer(site.latDeg, site.lonDeg, 100);
const arcsec = (deg: number) => Math.abs(deg) * 3600;
let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe("angles", () => {
  it("normalises and measures separation", () => {
    expect(norm360(-30)).toBe(330);
    expect(norm360(720)).toBe(0);
    expect(norm180(190)).toBe(-170);
    expect(norm180(180)).toBe(180);
    expect(separationDeg(10, 20, 10, 20)).toBe(0);
    expect(separationDeg(0, 0, 90, 0)).toBeCloseTo(90, 10);
    expect(separationDeg(0, 89, 180, 89)).toBeCloseTo(2, 10);
  });
});

describe("time (vs astronomy-engine)", () => {
  it("julianDate of J2000 and unix epoch", () => {
    expect(julianDate(new Date(Date.UTC(2000, 0, 1, 12)))).toBe(2451545);
    expect(julianDate(new Date(0))).toBe(2440587.5);
  });

  it("GMST/LST agree with astronomy-engine sidereal time to < 1 s of time", () => {
    for (let i = 0; i < 50; i++) {
      const d = new Date(Date.UTC(1990, 0, 1) + rnd() * 50 * 365.25 * 864e5);
      // astronomy-engine returns apparent sidereal time (includes nutation, < 1.2 s); compare loosely.
      const ae = AE.SiderealTime(d) * 15;
      expect(arcsec(norm180(gmstDeg(julianDate(d)) - ae))).toBeLessThan(20);
      expect(norm360(lstDeg(julianDate(d), site.lonDeg) - gmstDeg(julianDate(d)))).toBeCloseTo(site.lonDeg, 9);
    }
  });
});

describe("coordinates (vs astronomy-engine)", () => {
  it("precession J2000 → date matches astronomy-engine within nutation/aberration (< 40″)", () => {
    for (let i = 0; i < 30; i++) {
      const d = new Date(Date.UTC(2026, 0, 1) + rnd() * 3 * 365.25 * 864e5);
      const p = { raDeg: rnd() * 360, decDeg: (rnd() * 2 - 1) * 80 };
      const vec = AE.VectorFromSphere(new AE.Spherical(p.decDeg, p.raDeg, 1), AE.MakeTime(d));
      const ofDate = AE.EquatorFromVector(AE.RotateVector(AE.Rotation_EQJ_EQD(AE.MakeTime(d)), vec));
      const mine = precessFromJ2000(p, julianDate(d));
      expect(separationDeg(mine.raDeg, mine.decDeg, ofDate.ra * 15, ofDate.dec) * 3600).toBeLessThan(40);
    }
  });

  it("toHorizontal matches astronomy-engine Horizon and round-trips through toEquatorial", () => {
    for (let i = 0; i < 100; i++) {
      const d = new Date(Date.UTC(2026, 10, 29) + rnd() * 864e5);
      const p = { raDeg: rnd() * 360, decDeg: (rnd() * 2 - 1) * 85 };
      const h = toHorizontal(p, site, d);
      const ae = AE.Horizon(AE.MakeTime(d), observer, p.raDeg / 15, p.decDeg, undefined);
      expect(separationDeg(h.azDeg, h.altDeg, ae.azimuth, ae.altitude) * 3600).toBeLessThan(20);
      const back = toEquatorial(h, site, d);
      expect(separationDeg(back.raDeg, back.decDeg, p.raDeg, p.decDeg) * 3600).toBeLessThan(1e-3);
    }
    expect(hourAngleDeg(lstDeg(julianDate(new Date(0)), site.lonDeg), julianDate(new Date(0)), site)).toBeCloseTo(0, 9);
  });

  it("refraction matches astronomy-engine 'normal' refraction to < 0.5′ above 5°", () => {
    for (const alt of [5, 10, 20, 45, 70, 89]) {
      const ae = AE.Refraction("normal", alt);
      expect(Math.abs(refractionDeg(alt) - ae) * 60).toBeLessThan(0.5);
    }
    expect(refractionDeg(-5)).toBe(refractionDeg(-1)); // clamped
    expect(apparentAltDeg(45)).toBeCloseTo(45 + refractionDeg(45), 12);
  });
});

describe("sun", () => {
  it("matches astronomy-engine apparent Sun to < 0.02°", () => {
    for (let i = 0; i < 40; i++) {
      const d = new Date(Date.UTC(2020, 0, 1) + rnd() * 10 * 365.25 * 864e5);
      const mine = sunPosition(d);
      const ae = AE.Equator(AE.Body.Sun, AE.MakeTime(d), observer, true, true);
      expect(separationDeg(mine.raDeg, mine.decDeg, ae.ra * 15, ae.dec)).toBeLessThan(0.02);
    }
  });
});

describe("pointing model", () => {
  const truth: AltAzModel = { IA: 0.8, IE: -0.3, CA: 0.15, NPAE: -0.05, AN: 0.4, AW: -0.2 };
  const sky = () => ({ azDeg: rnd() * 360, altDeg: 20 + rnd() * 60 });

  it("apply/remove are inverses", () => {
    for (let i = 0; i < 50; i++) {
      const s = sky();
      const back = removeModel(truth, applyModel(truth, s));
      expect(separationDeg(back.azDeg, back.altDeg, s.azDeg, s.altDeg) * 3600).toBeLessThan(1e-6);
    }
    expect(applyModel(ZERO_MODEL, { azDeg: 10, altDeg: 30 })).toEqual({ azDeg: 10, altDeg: 30 });
    expect(() => applyModel(truth, { azDeg: 0, altDeg: 88 })).toThrow(/zenith/);
  });

  it("recovers all six terms exactly from 3 noise-free points and reports ~0 RMS", () => {
    const obs: Observation[] = [{ azDeg: 30, altDeg: 30 }, { azDeg: 150, altDeg: 55 }, { azDeg: 260, altDeg: 40 }]
      .map((s) => ({ sky: s, enc: applyModel(truth, s) }));
    const fit = fitModel(obs);
    for (const k of Object.keys(truth) as (keyof AltAzModel)[]) expect(fit.model[k]).toBeCloseTo(truth[k], 9);
    expect(fit.rmsArcmin).toBeLessThan(1e-6);
  });

  it("averages noise with redundant points; can fit a subset of terms", () => {
    const obs: Observation[] = Array.from({ length: 12 }, () => {
      const s = sky();
      const e = applyModel(truth, s);
      return { sky: s, enc: { azDeg: e.azDeg + (rnd() - 0.5) * 0.02, altDeg: e.altDeg + (rnd() - 0.5) * 0.02 } };
    });
    const fit = fitModel(obs);
    expect(Math.abs(fit.model.AN - truth.AN)).toBeLessThan(0.02);
    expect(fit.rmsArcmin).toBeGreaterThan(0.05);
    expect(fit.rmsArcmin).toBeLessThan(1);
    expect(fit.residualsArcmin).toHaveLength(12);

    const offsetOnly = fitModel([{ sky: { azDeg: 0, altDeg: 30 }, enc: { azDeg: 1, altDeg: 29.5 } }], ["IA", "IE"]);
    expect(offsetOnly.model).toMatchObject({ IA: 1, IE: -0.5, CA: 0 });
  });

  it("rejects too few or degenerate points", () => {
    expect(() => fitModel([{ sky: { azDeg: 0, altDeg: 30 }, enc: { azDeg: 0, altDeg: 30 } }])).toThrow(/at least 3 points/);
    const same = { sky: { azDeg: 10, altDeg: 40 }, enc: { azDeg: 10, altDeg: 40 } };
    expect(() => fitModel([same, same, same])).toThrow(/singular/);
    expect(solve([[2, 0], [0, 4]], [2, 8])).toEqual([1, 2]);
    expect(solve([[0, 1], [1, 0]], [3, 5])).toEqual([5, 3]); // needs pivoting
  });

  it("level advice names the low side", () => {
    expect(levelAdvice(ZERO_MODEL)).toBe("mount is level (< 0.05°)");
    expect(levelAdvice({ ...ZERO_MODEL, AN: 0.4 })).toBe("tripod is 0.40° low toward N");
    expect(levelAdvice({ ...ZERO_MODEL, AW: 0.3 })).toBe("tripod is 0.30° low toward W");
    expect(levelAdvice({ ...ZERO_MODEL, AN: -0.3, AW: -0.3 })).toBe("tripod is 0.42° low toward SE");
  });
});

describe("safety", () => {
  const noon = new Date(Date.UTC(2026, 5, 21, 10, 50)); // Sun high over Warsaw
  const night = new Date(Date.UTC(2026, 11, 21, 22, 0));

  it("refuses targets near the Sun while it is up, allows them at night", () => {
    const sun = sunPosition(noon);
    const v = checkTarget({ raDeg: sun.raDeg + 5, decDeg: sun.decDeg }, site, noon);
    expect(v.ok).toBe(false);
    expect(!v.ok && v.reason).toMatch(/from the Sun/);
    const sunNight = sunPosition(night);
    const far = checkTarget({ raDeg: sunNight.raDeg + 5, decDeg: sunNight.decDeg }, site, night);
    expect(!far.ok && far.reason).not.toMatch(/Sun/); // Sun is down → only altitude rules apply
  });

  it("enforces minimum altitude, horizon mask and zenith keyhole", () => {
    const polaris = { raDeg: 37.95, decDeg: 89.26 };
    expect(checkTarget(polaris, site, night).ok).toBe(true);
    const mask: [number, number][] = [[0, 60], [90, 10], [270, 10]];
    const blocked = checkTarget(polaris, site, night, { ...DEFAULT_LIMITS, horizon: mask });
    expect(!blocked.ok && blocked.reason).toMatch(/below the horizon limit/);
    const zen = toEquatorial({ azDeg: 0, altDeg: 89.5 }, site, night);
    const z = checkTarget(zen, site, night);
    expect(!z.ok && z.reason).toMatch(/zenith/);
    const low = toEquatorial({ azDeg: 180, altDeg: 5 }, site, night);
    expect(checkTarget(low, site, night, { ...DEFAULT_LIMITS, horizon: [] }).ok).toBe(false);
  });

  it("interpolates the horizon mask with wrap-around and duplicate azimuths", () => {
    const mask: [number, number][] = [[350, 20], [10, 40], [180, 0]];
    expect(horizonAltAt(mask, 0)).toBeCloseTo(30, 9);
    expect(horizonAltAt(mask, 360)).toBeCloseTo(30, 9);
    expect(horizonAltAt(mask, 95)).toBeCloseTo(20, 9);
    expect(horizonAltAt([[100, 5], [100, 25]], 100)).toBe(25);
    expect(horizonAltAt([[-10, 7]], 200)).toBe(7);
  });
});
