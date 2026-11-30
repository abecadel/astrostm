import { apparentAltDeg, precessFromJ2000, type Site } from "@astrostm/astro/coords";
import { checkTarget, DEFAULT_LIMITS } from "@astrostm/astro/safety";
import { julianDate } from "@astrostm/astro/time";
import { StatusFlag } from "@astrostm/protocol";
import { TARGETS, findTarget } from "@astrostm/planner/catalog";
import { makeTransport } from "./link.js";
import { MountClient } from "./mount.js";
import { SimTransport } from "./transports/sim.js";
import { loadSite } from "./site.js";
import { support, type Transport } from "./transports/types.js";
import { $, initNightMode, logTo } from "./ui.js";

export interface ControlOptions {
  pollMs: number;
  /** Fixed clock for planning / tests (?t=ISO in the URL). */
  now: () => Date;
  /** Initial simulator pointing. */
  sim: { azDeg: number; altDeg: number };
}

export function clockFromUrl(search: string): () => Date {
  const t = new URLSearchParams(search).get("t");
  const fixed = t ? new Date(t) : null;
  return fixed && !Number.isNaN(fixed.getTime()) ? () => fixed : () => new Date();
}

export const fmtDeg = (d: number) => `${d.toFixed(2)}°`;

/** Parse "az:alt, az:alt, …" into a horizon mask. Throws with a helpful message on bad input. */
export function parseHorizon(text: string): [number, number][] {
  const pts: [number, number][] = [];
  for (const part of text.split(/[,;]/).map((x) => x.trim()).filter(Boolean)) {
    const m = part.match(/^(-?\d+(?:\.\d+)?)\s*:\s*(-?\d+(?:\.\d+)?)$/);
    if (!m) throw new Error(`horizon point "${part}" is not az:alt`);
    const az = Number(m[1]), alt = Number(m[2]);
    if (alt < -5 || alt > 90) throw new Error(`horizon altitude ${alt}° out of range`);
    pts.push([az, alt]);
  }
  return pts;
}

export function flagText(flags: number): string {
  const parts = [];
  if (flags & StatusFlag.Slewing) parts.push("moving");
  if (flags & StatusFlag.Tracking) parts.push("tracking");
  if (flags & StatusFlag.LimitHit) parts.push("limit reached");
  return parts.length ? parts.join(" · ") : "idle";
}

export const MOUNT_NAMES: Record<number, string> = { 0: "simulated mount", 1: "Sky-Watcher alt-az", 2: "iOptron (v2.5)" };
export const mountName = (kind: number) => MOUNT_NAMES[kind] ?? `mount type ${kind}`;

export function siteSummary(lat: number, lon: number, horizonPoints: number): string {
  const ns = lat >= 0 ? "N" : "S", ew = lon >= 0 ? "E" : "W";
  const h = horizonPoints ? ` · horizon: ${horizonPoints} point${horizonPoints > 1 ? "s" : ""}` : "";
  return `Site ${Math.abs(lat).toFixed(2)}°${ns} ${Math.abs(lon).toFixed(2)}°${ew}${h}`;
}

export interface ControlPage {
  connect(kind: string): Promise<void>;
  disconnect(): Promise<void>;
  gotoTarget(raDeg: number, decDeg: number, label: string): Promise<boolean>;
  stop(): Promise<void>;
  jog(axis: 0 | 1, rate: number): Promise<void>;
  poll(): Promise<void>;
  site(): Site;
  readonly client: MountClient | null;
}

export function initControlPage(opts: Partial<ControlOptions> = {}): ControlPage {
  const o: ControlOptions = { pollMs: 250, now: clockFromUrl(location.search), sim: { azDeg: 0, altDeg: 45 }, ...opts };
  initNightMode();
  const log = logTo($("#log"));
  const conn = $("#conn"), pos = $("#pos"), flagsEl = $("#flags"), verdict = $("#verdict"), dot = $("#dot");
  const sel = $<HTMLSelectElement>("#target");
  for (const t of TARGETS) sel.add(new Option(t.name, t.id));
  // Arriving from Tonight's "GoTo" link preselects the target.
  const wanted = new URLSearchParams(location.search).get("target");
  if (wanted && findTarget(wanted)) sel.value = wanted;
  let client: MountClient | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;

  const saved = loadSite(); // site chosen on the Tonight page
  if (saved) {
    $<HTMLInputElement>("#lat").value = String(saved.latDeg);
    $<HTMLInputElement>("#lon").value = String(saved.lonDeg);
  }
  const site = (): Site => ({ latDeg: Number($<HTMLInputElement>("#lat").value), lonDeg: Number($<HTMLInputElement>("#lon").value) });
  const renderSite = () => {
    let n = 0;
    try { n = parseHorizon($<HTMLInputElement>("#horizon").value).length; } catch { /* shown on GoTo */ }
    const { latDeg, lonDeg } = site();
    $("#sitesummary").textContent = `${siteSummary(latDeg, lonDeg, n)} · UTC ${o.now().toISOString().slice(11, 16)}`;
  };
  renderSite();
  for (const id of ["#lat", "#lon", "#horizon"]) $(id).addEventListener("input", renderSite);

  // Only offer transports this browser can actually use.
  const sup = support() as unknown as Record<string, boolean>;
  for (const b of document.querySelectorAll<HTMLButtonElement>("button[data-needs]")) b.hidden = !sup[b.dataset.needs!];

  let rate = 2;
  for (const b of document.querySelectorAll<HTMLButtonElement>("button.speed")) {
    b.onclick = () => {
      rate = Number(b.dataset.rate);
      for (const x of document.querySelectorAll("button.speed")) x.setAttribute("aria-checked", String(x === b));
    };
  }

  function setEnabled(on: boolean) {
    for (const el of document.querySelectorAll<HTMLButtonElement>("#stop, #goto, #gotoCustom, button.jog")) el.disabled = !on;
  }

  async function poll() {
    if (!client) return;
    try {
      const s = await client.status();
      pos.textContent = `Az ${fmtDeg(s.azDeg)}  ·  Alt ${fmtDeg(s.altDeg)}`;
      flagsEl.textContent = flagText(s.flags);
    } catch (e) {
      flagsEl.textContent = `status: ${(e as Error).message}`;
    }
    renderSite();
  }

  async function disconnect() {
    clearInterval(timer);
    client?.close();
    await client?.transport.close();
    client = null;
    conn.textContent = "disconnected";
    conn.className = "";
    pos.textContent = "not connected";
    flagsEl.textContent = "";
    dot.classList.remove("on");
    setEnabled(false);
  }

  async function connect(kind: string) {
    await disconnect();
    const t: Transport = kind === "sim"
      ? new SimTransport(o.sim)
      : makeTransport(kind, $<HTMLInputElement>("#wsurl").value, $<HTMLInputElement>("#relayurl").value);
    t.onClose = (reason) => { log(reason); void disconnect(); };
    conn.textContent = `connecting via ${t.name}…`;
    try {
      await t.connect();
      const c = new MountClient(t);
      const info = await c.info();
      client = c;
      conn.textContent = `connected via ${t.name} · ${mountName(info.mountKind)} · firmware ${info.firmware}`;
      conn.className = "ok";
      dot.classList.add("on");
      setEnabled(true);
      timer = setInterval(() => void poll(), o.pollMs);
      await poll();
      log(conn.textContent);
    } catch (e) {
      log(`connect failed (${t.name}): ${(e as Error).message}`);
      await t.close();
      conn.textContent = "disconnected";
    }
  }

  async function run(what: string, fn: (c: MountClient) => Promise<void>) {
    if (!client) return;
    try {
      await fn(client);
    } catch (e) {
      verdict.textContent = `${what} failed: ${(e as Error).message}`;
      verdict.className = "bad";
      log(verdict.textContent);
    }
  }

  const stop = () => run("stop", async (c) => { await c.command({ type: "stop" }); log("STOP"); });
  const jog = (axis: 0 | 1, rate: number) => run("move", (c) => c.command({ type: "jog", axis, rateDegS: rate }));

  async function gotoTarget(raDeg: number, decDeg: number, label: string): Promise<boolean> {
    if (!client) return false;
    const now = o.now();
    const ofDate = precessFromJ2000({ raDeg, decDeg }, julianDate(now));
    let horizon: [number, number][];
    try {
      horizon = parseHorizon($<HTMLInputElement>("#horizon").value);
    } catch (e) {
      verdict.textContent = `${label}: ${(e as Error).message}`;
      verdict.className = "bad";
      return false;
    }
    const v = checkTarget(ofDate, site(), now, { ...DEFAULT_LIMITS, horizon });
    if (!v.ok) {
      verdict.textContent = `${label}: refused — ${v.reason}`;
      verdict.className = "bad";
      log(verdict.textContent);
      return false;
    }
    const alt = apparentAltDeg(v.horizontal.altDeg);
    let ok = false;
    await run(`GoTo ${label}`, async (c) => {
      await c.command({ type: "gotoAltAz", azDeg: v.horizontal.azDeg, altDeg: alt });
      verdict.textContent = `${label}: slewing to Az ${fmtDeg(v.horizontal.azDeg)}, Alt ${fmtDeg(alt)}`;
      verdict.className = "ok";
      log(verdict.textContent);
      ok = true;
    });
    return ok;
  }

  // ---- wiring ----
  document.querySelectorAll<HTMLButtonElement>("button[data-t]").forEach((b) => (b.onclick = () => connect(b.dataset.t!)));
  $("#stop").onclick = () => void stop();
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === " ") void stop(); });
  $("#goto").onclick = () => {
    const t = findTarget(sel.value)!;
    void gotoTarget(t.raDeg, t.decDeg, t.name);
  };
  $("#gotoCustom").onclick = () => {
    const ra = Number($<HTMLInputElement>("#ra").value), dec = Number($<HTMLInputElement>("#dec").value);
    void gotoTarget(ra, dec, `RA ${ra} Dec ${dec}`);
  };
  for (const b of document.querySelectorAll<HTMLButtonElement>("button.jog")) {
    const axis = Number(b.dataset.axis) as 0 | 1, dir = Number(b.dataset.dir);
    b.addEventListener("pointerdown", () => void jog(axis, rate * dir));
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => void jog(axis, 0));
  }
  $("#geo").onclick = () =>
    navigator.geolocation.getCurrentPosition(
      (p) => {
        $<HTMLInputElement>("#lat").value = p.coords.latitude.toFixed(4);
        $<HTMLInputElement>("#lon").value = p.coords.longitude.toFixed(4);
        renderSite();
        log("site set from device location");
      },
      (e) => log(`location unavailable: ${e.message}`),
    );

  return { connect, disconnect, gotoTarget, stop, jog, poll, site, get client() { return client; } };
}
