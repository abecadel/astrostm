import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { altChart, cloudStrip, darknessText, eventItem, initTonightPage, localHHMM, pickCard } from "../src/tonight.js";
import { TARGETS } from "@astrostm/planner/catalog";
import { recommend } from "@astrostm/planner/recommend";
import { $ } from "../src/ui.js";
import type { WebMcpTool } from "../src/webmcp.js";
import { loadPage, tick } from "./helpers.js";
import { hourly, night } from "./weather.test.js";
import { buildNight } from "@astrostm/planner/night";

const NOW = new Date("2026-11-29T21:00:00Z");
const okFetch = (cloud: [number, number, number] = [0, 0, 0]) =>
  vi.fn(async () => ({ ok: true, json: async () => ({ hourly: hourly(() => cloud) }) })) as unknown as typeof fetch;
const until = async (cond: () => boolean) => { for (let i = 0; i < 300 && !cond(); i++) await tick(10); if (!cond()) throw new Error("timeout"); };

beforeEach(() => loadPage("index.html"));
afterEach(() => localStorage.clear());

describe("tonight helpers", () => {
  it("formats local times, darkness and cloud strips", () => {
    expect(localHHMM(new Date("2026-11-29T16:35:00Z"), 60)).toBe("17:35");
    expect(darknessText(night, 60)).toMatch(/^Dark 17:\d\d – 05:\d\d$/);
    const jun = buildNight({ latDeg: 52.2297, lonDeg: 21.0122 }, new Date("2026-06-21T21:00:00Z"));
    expect(darknessText(jun, 120)).toMatch(/^No astronomical darkness tonight \(Sun only reaches -14\.\d°\)/);
    expect(cloudStrip(null, 0)).toBe("");
    const strip = cloudStrip({ perSample: new Float64Array(), hourly: [
      { time: new Date("2026-11-29T18:00:00Z"), cloud: 0.25, rain: false },
      { time: new Date("2026-11-29T19:00:00Z"), cloud: 1, rain: true },
    ] }, 60);
    expect(strip).toContain('title="19:00 25% cloud"');
    expect(strip).toContain(">19<"); // 18 UTC is a 3-hour mark → labelled in local time
    expect(strip).toContain("rain");
  });

  it("escapes names in pick cards", () => {
    const html = pickCard({
      target: { id: "x", name: "<Evil & \"Co\">", kind: "cluster", raDeg: 0, decDeg: 0, mag: 5, sizeArcmin: [5, 5], fame: 1 },
      score: 1, difficulty: "Too faint", best: { time: NOW, altDeg: 50, azDeg: 180, direction: "S" }, window: { from: NOW, to: NOW },
      eyepiece: { mm: 25, magnification: 30, fill: 0.5 }, moonUpAtBest: false, moonSepDeg: 90, altSeries: new Float64Array(), why: "Easy · best 20:00",
    });
    expect(html).not.toContain("<svg");
    expect(html).toContain("&lt;Evil &amp; &quot;Co&quot;&gt;");
    expect(html).toContain('class="badge too-faint"');
    expect(html).toContain('href="./tools/control/?target=x"');
  });
});

describe("altitude chart and events", () => {
  it("draws the night (Sun below −6°) with the dark band, the 20° line and the best moment", () => {
    const m42 = recommend(night, TARGETS, { k: 20 }).find((p) => p.target.id === "m42")!;
    const svg = altChart(m42, night, 60);
    expect(svg).toMatch(/aria-label="Altitude from 1\d:\d\d to 0\d:\d\d, peak 3\d°"/);
    expect(svg).toContain("<rect");
    expect(svg).toMatch(/<circle cx="\d+(\.\d)?" cy="2\d\.\d"/); // ~32° → y ≈ 26
    const pts = svg.match(/points="([^"]+)"/)![1]!.split(" ");
    expect(pts[0]!.startsWith("0.0,")).toBe(true);
    expect(pts.at(-1)!.startsWith("100.0,")).toBe(true);
    expect(pts.every((pt) => +pt.split(",")[1]! <= 40)).toBe(true); // below-horizon parts clamp to the axis
    expect(pickCard(m42, night, 60)).toContain('<svg class="alt"');
  });

  it("lists events with local dates; unseen ones are dimmed and text is escaped", () => {
    const html = eventItem({ date: new Date("2026-12-13T23:30:00Z"), kind: "meteors", title: "Geminids <peak>", detail: "a & b", visible: true }, 60);
    expect(html).toBe('<li class="event meteors"><b>Mon 14 Dec</b> Geminids &lt;peak&gt; <span class="muted">— a &amp; b</span></li>');
    expect(eventItem({ date: NOW, kind: "conjunction", title: "x", detail: "y", visible: false }, 0)).toContain('class="event conjunction unseen"');
  });
});

describe("tonight page", () => {
  it("renders darkness, Moon, planets, weather and picks for the fallback site", async () => {
    const page = initTonightPage({ now: () => NOW, fetchFn: okFetch(), tzOffsetMin: 60 });
    await until(() => /Clear/.test($("#weather").textContent!));
    expect($("#where").textContent).toBe("Warsaw (approximate)");
    expect($("#dark").textContent).toMatch(/^Dark /);
    expect($("#moon").textContent).toMatch(/^Moon: .*, 65% lit$/);
    expect($("#planets").textContent).toMatch(/Jupiter/);
    expect($("#weather").className).toBe("ok");
    expect($("#clouds").children.length).toBeGreaterThan(5);
    expect(page.picks.length).toBe(8);
    expect($("#picks").querySelectorAll("li.pick")).toHaveLength(8);
    expect(page.night!.astroNight).toBe(true);
    expect($("#picks").querySelectorAll("svg.alt")).toHaveLength(8);
    expect($("#events").textContent).toMatch(/Geminids peak/);
  });

  it("cloudy forecast and offline forecast", async () => {
    initTonightPage({ now: () => NOW, fetchFn: okFetch([100, 100, 100]), tzOffsetMin: 60 });
    await until(() => /Cloudy/.test($("#weather").textContent!));
    expect($("#weather").className).toBe("bad");
    expect($("#picks").textContent).toContain("Clouded out");

    loadPage("index.html");
    const offline = vi.fn(async () => { throw new TypeError("offline"); }) as unknown as typeof fetch;
    initTonightPage({ now: () => NOW, fetchFn: offline, tzOffsetMin: 60 });
    await until(() => /unavailable/.test($("#weather").textContent!));
    expect($("#picks").querySelectorAll("li.pick").length).toBeGreaterThan(0); // still useful offline

    loadPage("index.html");
    initTonightPage({ now: () => NOW, fetchFn: okFetch([40, 40, 40]), tzOffsetMin: 60 });
    await until(() => /Partly cloudy/.test($("#weather").textContent!));
    expect($("#weather").className).toBe("");
  });

  it("nothing to show (polar site in summer) and default timezone/fetch wiring", async () => {
    const page = initTonightPage({ now: () => new Date("2026-06-21T22:00:00Z"), fetchFn: okFetch() });
    await page.setSite({ latDeg: 78.2, lonDeg: 15.6, name: "Svalbard" });
    expect($("#dark").textContent).toMatch(/No astronomical darkness/);
    expect($("#picks").textContent).toMatch(/Nothing well placed|Clouded out/);
    expect($("#planets").textContent).toBe("No bright planets well placed tonight.");
    vi.stubGlobal("fetch", okFetch());
    loadPage("index.html");
    initTonightPage({ now: () => NOW });
    await until(() => /Clear|unavailable/.test($("#weather").textContent!));
  });

  it("geolocation saves the site; failure is shown", async () => {
    let fail = false;
    vi.stubGlobal("navigator", { ...navigator, geolocation: { getCurrentPosition: (ok: (p: unknown) => void, err: (e: { message: string }) => void) =>
      fail ? err({ message: "denied" }) : ok({ coords: { latitude: 50.061432, longitude: 19.936580 } }) } });
    initTonightPage({ now: () => NOW, fetchFn: okFetch(), tzOffsetMin: 60 });
    $("#locate").click();
    await until(() => $("#where").textContent === "50.06°, 19.94°");
    expect(JSON.parse(localStorage.getItem("astrostm.site")!)).toMatchObject({ latDeg: 50.0614, lonDeg: 19.9366 });
    fail = true;
    $("#locate").click();
    expect($("#where").textContent).toBe("50.06°, 19.94° — location unavailable: denied");
  });

  it("registers read-only WebMCP tools that answer from the same engine", async () => {
    const tools: WebMcpTool[] = [];
    vi.stubGlobal("navigator", { ...navigator, modelContext: { registerTool: (t: WebMcpTool) => tools.push(t) } });
    initTonightPage({ now: () => NOW, fetchFn: okFetch(), tzOffsetMin: 60 });
    await until(() => /Clear/.test($("#weather").textContent!));
    expect(tools.map((t) => t.name)).toEqual(["tonight_conditions", "recommend_targets", "upcoming_events"]);
    expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
    const cond = (await tools[0]!.execute({})) as { darkness: string; weather: { verdict: string } };
    expect(cond.darkness).toMatch(/^Dark/);
    expect(cond.weather.verdict).toBe("Clear");
    const recs = (await tools[1]!.execute({ k: 3 })) as { id: string; why: string }[];
    expect(recs).toHaveLength(3);
    expect(recs[0]!.why).toMatch(/best/);
    expect((recs[0] as unknown as { direction: string }).direction).toMatch(/^[NESW]{1,2}$/);
    const elsewhere = (await tools[1]!.execute({ lat: -33.9, lon: 18.4 })) as { id: string }[];
    expect(elsewhere.length).toBeGreaterThan(0);
    const ev = (await tools[2]!.execute({})) as { title: string; date: string }[];
    expect(ev.some((e) => e.title === "Geminids peak" && e.date.startsWith("2026-12-14"))).toBe(true);
    const ev90 = (await tools[2]!.execute({ days: 90 })) as { title: string }[];
    expect(ev90.some((e) => e.title === "Jupiter at opposition")).toBe(true);
  });

});
