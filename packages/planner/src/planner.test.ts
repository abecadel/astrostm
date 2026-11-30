import * as AE from "astronomy-engine";
import { describe, expect, it } from "vitest";
import {
  bestEyepiece, bortleToSqm, buildNight, DISCOVERY_150P, difficulty, findTarget, magToNL, moonlightNL, moonPhaseName,
  nightStart, nLToMag, recommend, skyMag, skyWeight, surfaceBrightness, TARGETS, visiblePlanets,
} from "./index.js";

const WARSAW = { latDeg: 52.2297, lonDeg: 21.0122 };
const nov = buildNight(WARSAW, new Date("2026-11-29T21:00:00Z"));
const jun = buildNight(WARSAW, new Date("2026-06-21T21:00:00Z"));

describe("night grid", () => {
  it("starts at the most recent local solar noon", () => {
    const s = nightStart(new Date("2026-11-29T21:00:00Z"), 21.0122);
    expect(s.toISOString().slice(0, 13)).toBe("2026-11-29T10");
    expect(nightStart(new Date("2026-11-30T05:00:00Z"), 21.0122).toISOString().slice(0, 10)).toBe("2026-11-29");
    expect(nightStart(new Date("2026-11-29T09:00:00Z"), 21.0122).toISOString().slice(0, 10)).toBe("2026-11-28");
    expect(nightStart(new Date("2026-11-29T00:30:00Z"), -150).toISOString().slice(0, 10)).toBe("2026-11-28");
  });

  it("late November in Warsaw has a long astronomical night matching astronomy-engine", () => {
    expect(nov.astroNight).toBe(true);
    expect(nov.minSunAlt).toBeLessThan(-55);
    const obs = new AE.Observer(WARSAW.latDeg, WARSAW.lonDeg, 0);
    const dusk = AE.SearchAltitude(AE.Body.Sun, obs, -1, nov.start, 1, -18)!.date;
    const dawn = AE.SearchAltitude(AE.Body.Sun, obs, +1, nov.start, 2, -18)!.date;
    expect(Math.abs(nov.astroDusk!.getTime() - dusk.getTime())).toBeLessThan(11 * 60e3); // within one 10-min step
    expect(Math.abs(nov.astroDawn!.getTime() - dawn.getTime())).toBeLessThan(11 * 60e3);
    expect(nov.dark.some((d) => d === 1)).toBe(true);
    expect(nov.n).toBe(145);
  });

  it("midsummer at 52°N has no astronomical darkness (Sun min ≈ −14.5°)", () => {
    expect(jun.astroNight).toBe(false);
    expect(jun.astroDusk).toBeNull();
    expect(jun.minSunAlt).toBeGreaterThan(-15);
    expect(jun.minSunAlt).toBeLessThan(-14);
    expect(Math.max(...jun.dark)).toBeLessThan(1);
  });

  it("moon phase names", () => {
    expect(moonPhaseName(new Date("2026-11-24T14:00:00Z"))).toBe("full Moon"); // full Moon 24 Nov 2026
    expect(moonPhaseName(new Date("2026-12-09T00:52:00Z"))).toBe("new Moon");
  });
});

describe("sky brightness", () => {
  it("converts mag/arcsec² ↔ nL and maps Bortle", () => {
    expect(nLToMag(magToNL(20.3))).toBeCloseTo(20.3, 9);
    expect(bortleToSqm(1)).toBe(21.9);
    expect(bortleToSqm(5)).toBe(20.3);
    expect(bortleToSqm(12)).toBe(18.0);
    expect(bortleToSqm(0)).toBe(21.9);
  });

  it("moonlight: none when the Moon is down, brighter when closer and fuller", () => {
    expect(moonlightNL(0, 30, 95, 40)).toBe(0);
    const near = moonlightNL(10, 10, 40, 40), far = moonlightNL(10, 90, 40, 40), thin = moonlightNL(120, 10, 40, 40);
    expect(near).toBeGreaterThan(far);
    expect(near).toBeGreaterThan(thin);
    expect(skyMag(21, 10, 10, 40, 40)).toBeLessThan(21 - 3); // full-ish Moon 10° away: ≥ 3 mag brighter
    expect(skyMag(21, 10, 30, 95, 40)).toBeCloseTo(21, 9);
    expect(moonlightNL(10, 10, 40, 95)).toBeGreaterThan(0); // target below horizon: airmass clamped
  });

  it("surface brightness and contrast weight", () => {
    expect(surfaceBrightness(4, 85, 60)).toBeCloseTo(21.9, 1);
    expect(skyWeight(14, 21.9)).toBeCloseTo(1, 3);
    expect(skyWeight(22, 21.9)).toBeLessThanOrEqual(1);
    expect(skyWeight(22, 18)).toBeLessThan(skyWeight(22, 20));
  });
});

describe("recommendations", () => {
  it("new-Moon December night, Warsaw: winter showpieces make the visual top 10", () => {
    const dec = buildNight(WARSAW, new Date("2026-12-10T21:00:00Z"));
    expect(dec.moonIllum).toBeLessThan(0.05);
    const ids = recommend(dec, TARGETS, { k: 10 }, 60).map((p) => p.target.id);
    for (const id of ["m42", "m45", "m31", "ngc869"]) expect(ids).toContain(id);
  });

  it("moonlit late-November night: M42 still listed, the Moon is explained", () => {
    const picks = recommend(nov, TARGETS, { k: 12 }, 60);
    const ids = picks.map((p) => p.target.id);
    expect(ids).toContain("m42");
    expect(ids).not.toContain("vega"); // stars are not "tonight" picks
    for (let i = 1; i < picks.length; i++) expect(picks[i - 1]!.score).toBeGreaterThanOrEqual(picks[i]!.score);
    const m42 = picks.find((p) => p.target.id === "m42")!;
    expect(m42.why).toMatch(/^Easy · best \d\d:\d\d at 3\d° · good \d\d:\d\d–\d\d:\d\d · Moon .* · 25 mm → 30×$/);
    expect(m42.window.from.getTime()).toBeLessThanOrEqual(m42.best.time.getTime());
    expect(m42.window.to.getTime()).toBeGreaterThanOrEqual(m42.best.time.getTime());
  });

  it("respects k, kinds, minimum altitude, horizon mask and clouds", () => {
    expect(recommend(nov, TARGETS, { k: 3 })).toHaveLength(3);
    expect(recommend(nov, TARGETS, { kinds: ["planetary"] }).every((p) => p.target.kind === "planetary")).toBe(true);
    expect(recommend(nov, TARGETS, { minAltDeg: 89 })).toHaveLength(0);
    const north = findTarget("m81")!;
    expect(recommend(nov, [north], { horizon: [[0, 85], [180, 85]] })).toHaveLength(0); // walled in
    expect(recommend(nov, [north], { horizon: [[0, 0]] })).toHaveLength(1);
    const overcast = recommend(nov, TARGETS, { cloud: new Float64Array(nov.n).fill(1) });
    expect(overcast).toHaveLength(0);
    const half = recommend(nov, TARGETS, { cloud: new Float64Array(nov.n).fill(0.5), k: 1 })[0]!;
    expect(half.score).toBeLessThan(recommend(nov, TARGETS, { k: 1 })[0]!.score);
    const sparse = recommend(nov, TARGETS, { cloud: [] , k: 1 }); // missing cloud samples = clear
    expect(sparse).toHaveLength(1);
  });

  it("summer night still offers bright targets (nautical darkness)", () => {
    const ids = recommend(jun, TARGETS, { k: 10 }).map((p) => p.target.id);
    expect(ids).toContain("m13");
  });

  it("difficulty and eyepiece choice", () => {
    expect(difficulty(findTarget("m42")!, 5)).toBe("Easy");
    expect(difficulty(findTarget("m57")!, 5)).toBe("Easy");         // small and bright enough
    expect(difficulty(findTarget("m33")!, 5)).toBe("Moderate");     // low surface brightness
    expect(difficulty(findTarget("m51")!, 5)).toBe("Moderate");
    expect(difficulty(findTarget("m51")!, 8)).toBe("Difficult");    // city sky
    expect(difficulty({ ...findTarget("m51")!, mag: 11 }, 5)).toBe("Too faint");
    expect(difficulty({ ...findTarget("m51")!, mag: 9.5, sizeArcmin: [3, 2] }, 5)).toBe("Difficult");
    expect(difficulty({ ...findTarget("m51")!, mag: 9.5 }, 5)).toBe("Too faint"); // same mag, spread over 11′
    expect(recommend(nov, [{ ...findTarget("m51")!, mag: 12 }])).toHaveLength(0);
    expect(bestEyepiece(findTarget("m57")!, DISCOVERY_150P).mm).toBe(10);
    expect(bestEyepiece(findTarget("m31")!, DISCOVERY_150P).mm).toBe(25);
    expect(bestEyepiece(findTarget("m13")!, DISCOVERY_150P).mm).toBe(25);
  });
});

describe("planets", () => {
  it("lists planets above 10° after civil twilight, brightest first", () => {
    const p = visiblePlanets(nov);
    expect(p.length).toBeGreaterThan(2);
    for (let i = 1; i < p.length; i++) expect(p[i - 1]!.mag).toBeLessThanOrEqual(p[i]!.mag);
    expect(p.every((x) => x.altDeg >= 10)).toBe(true);
    expect(visiblePlanets(nov, 89)).toEqual([]);
  });
});
