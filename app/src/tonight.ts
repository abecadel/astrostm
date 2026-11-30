import type { Site } from "@astrostm/astro/coords";
import { TARGETS } from "@astrostm/planner/catalog";
import { visiblePlanets } from "@astrostm/planner/events";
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

export function pickCard(p: Pick): string {
  return `<li class="pick">
    <div class="pick-head"><b>${esc(p.target.name)}</b><span class="badge ${p.difficulty.toLowerCase().replace(" ", "-")}">${p.difficulty}</span></div>
    <p class="muted">${esc(p.why.slice(p.why.indexOf("·") + 2))}</p>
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
    $("#picks").innerHTML = picks.length ? picks.map(pickCard).join("") : `<li class="muted">Nothing well placed tonight with these settings.</li>`;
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
      $("#picks").innerHTML = picks.length ? picks.map(pickCard).join("") : `<li class="muted">Clouded out — nothing worth setting up for tonight.</li>`;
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
          bestTime: p.best.time.toISOString(), why: p.why,
        }));
      },
    },
  ]);

  return { render, setSite, get picks() { return picks; }, get night() { return night; } };
}
