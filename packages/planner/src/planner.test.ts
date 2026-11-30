import * as AE from "astronomy-engine";
import { describe, expect, it } from "vitest";
import {
  altitudeWeight, bestEyepiece, bortleToSqm, buildNight, compass, DISCOVERY_150P, difficulty, findTarget, magToNL, moonlightNL,
  moonPhaseName, nightStart, nLToMag, recommend, SHOWERS, skyMag, skyWeight, surfaceBrightness, TARGETS, upcomingEvents,
  visiblePlanets,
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
    expect(ids[0]).toBe("m45");
  });

  it("moonlit late-November night: M42 still listed, the Moon is explained", () => {
    const picks = recommend(nov, TARGETS, { k: 12 }, 60);
    const ids = picks.map((p) => p.target.id);
    expect(ids).toContain("m42");
    expect(ids).not.toContain("vega"); // stars are not "tonight" picks
    const m42 = picks.find((p) => p.target.id === "m42")!;
    expect(m42.best.direction).toBe("S");
    expect(m42.altSeries).toHaveLength(nov.n);
    expect(Math.max(...m42.altSeries)).toBeCloseTo(m42.best.altDeg, 0);
    expect(m42.why).toMatch(/^Easy · best \d\d:\d\d at 3\d° S · good \d\d:\d\d–\d\d:\d\d · Moon .* · 25 mm → 30×$/);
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

  it("diversity: at most 3 of a kind first, the rest keep their order after", () => {
    const all = recommend(nov, TARGETS, { k: 30, maxPerKind: Infinity });
    for (let i = 1; i < all.length; i++) expect(all[i - 1]!.score).toBeGreaterThanOrEqual(all[i]!.score);
    const div = recommend(nov, TARGETS, { k: 30 });
    expect(div.map((p) => p.target.id).sort()).toEqual(all.map((p) => p.target.id).sort()); // nothing lost
    const top8 = div.slice(0, 8);
    for (const kind of ["cluster", "galaxy", "globular"]) expect(top8.filter((p) => p.target.kind === kind).length).toBeLessThanOrEqual(3);
    const clusters = div.filter((p) => p.target.kind === "cluster");
    for (let i = 1; i < clusters.length; i++) expect(clusters[i - 1]!.score).toBeGreaterThanOrEqual(clusters[i]!.score);
  });

  it("low passes count for less than high ones; compass directions", () => {
    expect(altitudeWeight(20, 20)).toBeCloseTo(0.55);
    expect(altitudeWeight(40, 20)).toBeLessThan(1);
    expect(altitudeWeight(70, 20)).toBe(1);
    expect(compass(0)).toBe("N");
    expect(compass(359)).toBe("N");
    expect(compass(-90)).toBe("W");
    expect(compass(135)).toBe("SE");
    expect(compass(292)).toBe("W");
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
    expect(p.map((x) => x.name)).not.toContain("Neptune"); // ≈ 7.8 mag: left out by default
    expect(visiblePlanets(nov, 10, 3, 9).map((x) => x.name)).toContain("Neptune");
  });
});

describe("upcoming events", () => {
  const ev = upcomingEvents(WARSAW, new Date("2026-11-30T00:00:00Z"), 120);
  const find = (title: string) => ev.find((e) => e.title === title);

  it("is in date order and within the range", () => {
    for (let i = 1; i < ev.length; i++) expect(ev[i - 1]!.date.getTime()).toBeLessThanOrEqual(ev[i]!.date.getTime());
    expect(ev.every((e) => e.date.getTime() >= Date.parse("2026-11-30T00:00:00Z"))).toBe(true);
    expect(ev.every((e) => e.date.getTime() < Date.parse("2027-03-30T00:00:00Z"))).toBe(true);
  });

  it("Moon quarters match astronomy-engine dates", () => {
    expect(find("New Moon")!.date.toISOString().slice(0, 16)).toBe("2026-12-09T00:52");
    expect(find("Full Moon")!.date.toISOString().slice(0, 10)).toBe("2026-12-24");
    expect(ev.filter((e) => e.kind === "moon").length).toBeGreaterThanOrEqual(16);
  });

  it("meteor showers from solar longitude: Geminids 14 Dec 2026 with a thin Moon, Ursids moonlit", () => {
    const gem = find("Geminids peak")!;
    expect(gem.date.toISOString().slice(0, 10)).toBe("2026-12-14");
    expect(gem.detail).toMatch(/~150\/h .* good year/);
    expect(find("Ursids peak")!.detail).toMatch(/fewer faint meteors/);
    expect(find("Perseids peak")).toBeUndefined(); // August: outside the range
    expect(SHOWERS).toHaveLength(8);
  });

  it("Moon–planet pairings are flagged visible only when seen in a dark sky", () => {
    const pairs = ev.filter((e) => e.kind === "conjunction");
    expect(pairs.some((e) => e.title === "Moon near Jupiter" && e.visible && /about 1\.\d° apart/.test(e.detail))).toBe(true);
    const venus = pairs.find((e) => e.title === "Moon near Venus")!;
    expect(venus.visible).toBe(false);
    expect(venus.detail).toMatch(/daylight/);
  });

  it("oppositions and eclipses, with local visibility", () => {
    expect(find("Jupiter at opposition")!.date.toISOString().slice(0, 10)).toBe("2027-02-11");
    expect(find("Mars at opposition")!.date.toISOString().slice(0, 10)).toBe("2027-02-19");
    const pen = find("Penumbral lunar eclipse")!;
    expect(pen.visible).toBe(true);
    expect(pen.detail).toMatch(/subtle/);
    const tokyo = upcomingEvents({ latDeg: 35.7, lonDeg: 139.7 }, new Date("2027-02-15T00:00:00Z"), 10);
    expect(tokyo.find((e) => e.kind === "eclipse")!.visible).toBe(false); // Moon down at mid-eclipse
    const partial = upcomingEvents(WARSAW, new Date("2028-01-05T00:00:00Z"), 14).find((e) => e.kind === "eclipse")!;
    expect(partial.title).toBe("Partial lunar eclipse");
    expect(partial.detail).toBe("visible from your site");
    const sun = upcomingEvents(WARSAW, new Date("2027-07-25T00:00:00Z"), 14).find((e) => e.title.endsWith("solar eclipse"))!;
    expect(sun.date.toISOString().slice(0, 10)).toBe("2027-08-02");
    expect(sun.visible).toBe(true);
    expect(sun.detail).toMatch(/^30% of the Sun covered, Sun 52° up .*certified solar filter$/);
  });
});
