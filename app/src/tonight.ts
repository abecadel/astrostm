import type { Site } from "@astrostm/astro/coords";
import { TARGETS } from "@astrostm/planner/catalog";
import { upcomingEvents, visiblePlanets, type SkyEvent } from "@astrostm/planner/events";
import { buildNight, moonPhaseName, type Night } from "@astrostm/planner/night";
import { recommend, type Pick } from "@astrostm/planner/recommend";
import { clockFromUrl } from "./control.js";
import { FALLBACK_SITE, loadSite, saveSite, type SavedSite } from "./site.js";
import { $, initNightMode } from "./ui.js";
import { fetchClouds, verdictFor, type CloudForecast } from "./weather.js";
import { registerTools } from "./webmcp.js";

export interface TonightOptions { now: () => Date; fetchFn: typeof fetch; tzOffsetMin?: number }

const pad = (n: number) => String(n).padStart(2, "0");
export function localHHMM(d: Date, tzOffsetMin: number): string {
  const t = new Date(d.getTime() + tzOffsetMin * 60e3);
  return `${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}`;
}

export function darknessText(night: Night, tz: number): string {
  if (!night.astroNight) {
    return `No astronomical darkness tonight (Sun only reaches ${night.minSunAlt.toFixed(1)}°) — bright targets only`;
  }
  return `Dark ${localHHMM(night.astroDusk!, tz)} – ${localHHMM(night.astroDawn!, tz)}`;
}

export function cloudStrip(f: CloudForecast | null, tz: number): string {
  if (!f || !f.hourly.length) return "";
  return f.hourly.map((h) => `<span class="cell" title="${localHHMM(h.time, tz)} ${Math.round(h.cloud * 100)}% cloud${h.rain ? ", rain" : ""}" style="--c:${h.cloud.toFixed(2)}">${h.time.getUTCHours() % 3 === 0 ? localHHMM(h.time, tz).slice(0, 2) : ""}</span>`).join("");
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * Altitude sparkline over the night (Sun below −6°): the curve is the object's altitude, the shaded
 * band is astronomical darkness, the dot is the best moment. Pure SVG, no chart library.
 */
export function altChart(p: Pick, night: Night, tz: number): string {
  let a = 0, b = night.n - 1;
  while (night.sunAlt[a]! > -6) a++;
  while (night.sunAlt[b]! > -6) b--;
  const w = b - a, x = (i: number) => (((i - a) / w) * 100).toFixed(1), y = (alt: number) => (40 - (Math.max(alt, 0) / 90) * 40).toFixed(1);
  const pts: string[] = [];
  for (let i = a; i <= b; i++) pts.push(`${x(i)},${y(p.altSeries[i]!)}`);
  let band = "";
  for (let i = a; i <= b; i++) if (night.dark[i] === 1) band += `<rect x="${x(i)}" width="${(100 / w).toFixed(2)}" height="40" />`;
  const bi = night.times.indexOf(p.best.time);
  return `<svg class="alt" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Altitude from ${localHHMM(night.times[a]!, tz)} to ${localHHMM(night.times[b]!, tz)}, peak ${Math.round(p.best.altDeg)}°">
    <g class="dark">${band}</g><line class="min" x1="0" x2="100" y1="${y(20)}" y2="${y(20)}" />
    <polyline points="${pts.join(" ")}" /><circle cx="${x(bi)}" cy="${y(p.best.altDeg)}" r="1.6" />
  </svg><div class="alt-axis muted"><span>${localHHMM(night.times[a]!, tz)}</span><span>${localHHMM(night.times[b]!, tz)}</span></div>`;
}

export function eventItem(e: SkyEvent, tz: number): string {
  const d = new Date(e.date.getTime() + tz * 60e3);
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
  return `<li class="event ${e.kind}${e.visible ? "" : " unseen"}"><b>${day}</b> ${esc(e.title)} <span class="muted">— ${esc(e.detail)}</span></li>`;
}

export function pickCard(p: Pick, night?: Night, tz = 0): string {
  return `<li class="pick">
    <div class="pick-head"><b>${esc(p.target.name)}</b><span class="badge ${p.difficulty.toLowerCase().replace(" ", "-")}">${p.difficulty}</span></div>
    <p class="muted">${esc(p.why.slice(p.why.indexOf("·") + 2))}</p>
    ${night ? altChart(p, night, tz) : ""}
    <a class="button" href="./tools/control/?target=${encodeURIComponent(p.target.id)}">GoTo</a>
  </li>`;
}

export interface TonightPage {
  render(): Promise<void>;
  setSite(s: SavedSite): Promise<void>;
  readonly picks: Pick[];
  readonly night: Night | null;
}

export function initTonightPage(opts: Partial<TonightOptions> = {}): TonightPage {
  const o: TonightOptions = { now: clockFromUrl(location.search), fetchFn: (...a) => fetch(...a), ...opts };
  initNightMode();
  let site: SavedSite = loadSite() ?? FALLBACK_SITE;
  let picks: Pick[] = [];
  let night: Night | null = null;
  let clouds: CloudForecast | null = null;
  let events: SkyEvent[] = [];
  const tz = () => o.tzOffsetMin ?? -o.now().getTimezoneOffset();

  async function render() {
    const now = o.now();
    night = buildNight(site, now);
    $("#where").textContent = site.name;
    $("#date").textContent = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    $("#dark").textContent = darknessText(night, tz());
    const illum = Math.round(night.moonIllum * 100);
    $("#moon").textContent = `Moon: ${moonPhaseName(now)}, ${illum}% lit`;
    picks = recommend(night, TARGETS, {}, tz());
    const cards = (list: Pick[]) => list.map((p) => pickCard(p, night!, tz())).join("");
    $("#picks").innerHTML = picks.length ? cards(picks) : `<li class="muted">Nothing well placed tonight with these settings.</li>`;
    events = upcomingEvents(site, now, 30);
    $("#events").innerHTML = events.map((e) => eventItem(e, tz())).join("");
    const planets = visiblePlanets(night);
    $("#planets").textContent = planets.length
      ? planets.map((p) => `${p.name} (${p.mag.toFixed(1)}) best ${localHHMM(p.best, tz())} at ${Math.round(p.altDeg)}°`).join(" · ")
      : "No bright planets well placed tonight.";
    $("#weather").textContent = "Checking clouds…";
    clouds = await fetchClouds(site, night, o.fetchFn);
    const v = verdictFor(clouds);
    $("#weather").textContent = v.verdict === "Unknown" ? "Cloud forecast unavailable (offline?) — assuming clear" : `${v.verdict} · ${v.clearPct}% clear on average`;
    $("#weather").className = v.verdict === "Clear" ? "ok" : v.verdict === "Cloudy" ? "bad" : "";
    $("#clouds").innerHTML = cloudStrip(clouds, tz());
    if (clouds) {
      picks = recommend(night, TARGETS, { cloud: clouds.perSample }, tz());
      $("#picks").innerHTML = picks.length ? cards(picks) : `<li class="muted">Clouded out — nothing worth setting up for tonight.</li>`;
    }
  }

  async function setSite(s: SavedSite) {
    site = s;
    saveSite(s);
    await render();
  }

  $("#locate").onclick = () =>
    navigator.geolocation.getCurrentPosition(
      (p) => void setSite({ latDeg: +p.coords.latitude.toFixed(4), lonDeg: +p.coords.longitude.toFixed(4), name: `${p.coords.latitude.toFixed(2)}°, ${p.coords.longitude.toFixed(2)}°` }),
      (e) => ($("#where").textContent = `${site.name} — location unavailable: ${e.message}`),
    );

  void render(); // computes `night` synchronously before the first await

  registerTools([
    {
      name: "tonight_conditions",
      description: "Darkness window, Moon and cloud verdict for tonight at the user's site.",
      inputSchema: { type: "object", properties: {} },
      annotations: { readOnlyHint: true },
      execute: async () => ({
        site, darkness: darknessText(night!, tz()),
        moonIllumination: night!.moonIllum, weather: verdictFor(clouds),
      }),
    },
    {
      name: "recommend_targets",
      description: "Best deep-sky targets tonight for the user's telescope, with best time and reasons.",
      inputSchema: { type: "object", properties: { k: { type: "number", minimum: 1, maximum: 20 }, lat: { type: "number" }, lon: { type: "number" } } },
      annotations: { readOnlyHint: true },
      execute: async (input) => {
        const s: Site = typeof input.lat === "number" && typeof input.lon === "number" ? { latDeg: input.lat, lonDeg: input.lon } : site;
        const k = typeof input.k === "number" ? input.k : 8;
        const n = buildNight(s, o.now());
        return recommend(n, TARGETS, { k, cloud: s === site ? clouds?.perSample : undefined }, tz()).map((p) => ({
          id: p.target.id, name: p.target.name, difficulty: p.difficulty, score: +p.score.toFixed(3),
          bestTime: p.best.time.toISOString(), direction: p.best.direction, why: p.why,
        }));
      },
    },
    {
      name: "upcoming_events",
      description: "Moon phases, meteor shower peaks, Moon–planet pairings, oppositions and eclipses in the coming days, with visibility from the user's site.",
      inputSchema: { type: "object", properties: { days: { type: "number", minimum: 1, maximum: 120 } } },
      annotations: { readOnlyHint: true },
      execute: async (input) => {
        const days = typeof input.days === "number" ? input.days : 30;
        return (days === 30 ? events : upcomingEvents(site, o.now(), days)).map((e) => ({ ...e, date: e.date.toISOString() }));
      },
    },
  ]);

  return { render, setSite, get picks() { return picks; }, get night() { return night; } };
}
