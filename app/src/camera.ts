import { $, initNightMode } from "./ui.js";
import { accumulateLuma, detectStars, type DetectResult } from "./stars.js";

export type Caps = Record<string, unknown>;
export type RangeCap = { min: number; max: number; step?: number };

export const isRange = (v: unknown): v is RangeCap =>
  typeof v === "object" && v !== null && "min" in v && "max" in v;

/** Controls shown in the diagnostics table, in order. */
export const INTERESTING = ["exposureMode", "exposureTime", "exposureCompensation", "iso", "focusMode",
  "focusDistance", "whiteBalanceMode", "colorTemperature", "zoom", "frameRate", "width", "height", "torch"];

/** Manual value constraints need the matching *Mode set to manual first. */
export function manualFor(key: string, value: number): Caps {
  if (key === "exposureTime" || key === "iso") return { exposureMode: "manual", [key]: value };
  if (key === "focusDistance") return { focusMode: "manual", focusDistance: value };
  return { [key]: value };
}

const supportsManual = (v: unknown) => Array.isArray(v) && v.includes("manual");

/** "Night sky" preset: longest exposure, highest ISO, focus at infinity — whatever the browser allows. */
export function astroPresetFor(caps: Caps): Caps {
  const c: Caps = {};
  if (supportsManual(caps.exposureMode)) c.exposureMode = "manual";
  if (isRange(caps.exposureTime)) c.exposureTime = caps.exposureTime.max;
  if (isRange(caps.iso)) c.iso = caps.iso.max;
  if (supportsManual(caps.focusMode)) c.focusMode = "manual";
  if (isRange(caps.focusDistance)) c.focusDistance = caps.focusDistance.min; // 0 ≈ infinity on most devices
  if (supportsManual(caps.whiteBalanceMode)) c.whiteBalanceMode = "manual";
  return c;
}

/** Split constraints into mode keys and value keys (Chrome needs separate applyConstraints calls). */
export function splitModes(c: Caps): [Caps, Caps] {
  const modes: Caps = {}, values: Caps = {};
  for (const [k, v] of Object.entries(c)) (k.endsWith("Mode") ? modes : values)[k] = v;
  return [modes, values];
}

export function describeCap(cap: unknown): string {
  if (cap === undefined) return "not exposed";
  if (isRange(cap)) return `${cap.min} … ${cap.max}${cap.step ? ` (step ${cap.step})` : ""}`;
  return JSON.stringify(cap);
}

export function verdict(n: number): string {
  if (n >= 10) return `<span class="ok">enough for a wide-field solve (≥10)</span>`;
  if (n >= 5) return `<span>marginal (5–9)</span>`;
  return `<span class="bad">too few (&lt;5)</span>`;
}

/** Linear stretch background → 0, background + 25σ → 255 into RGBA. */
export function stretchToRgba(acc: Float32Array, res: DetectResult, out: Uint8ClampedArray): void {
  const lo = res.background, span = 25 * res.noise;
  for (let i = 0, j = 0; i < acc.length; i++, j += 4) {
    const v = ((acc[i]! - lo) / span) * 255;
    out[j] = out[j + 1] = out[j + 2] = v; // Uint8ClampedArray clamps to 0..255
    out[j + 3] = 255;
  }
}

type VideoWithRvfc = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => void };
type ImageCaptureCtor = new (t: MediaStreamTrack) => { takePhoto(): Promise<Blob> };

export interface CameraPage {
  report: Record<string, unknown>;
  start(): Promise<void>;
  stop(): void;
  apply(c: Caps): Promise<void>;
  astroPreset(): Promise<void>;
  stackFrames(): Promise<void>;
  photo(): Promise<void>;
  copyReport(): Promise<void>;
}

export function initCameraPage(): CameraPage {
  initNightMode();
  const video = $<VideoWithRvfc>("#video");
  const canvas = $<HTMLCanvasElement>("#canvas");
  const controls = $("#controls");
  const reportEl = $("#report");
  const result = $("#result");
  const btn = (id: string) => $<HTMLButtonElement>(id);
  let stream: MediaStream | null = null;
  let track: MediaStreamTrack | null = null;
  const ImageCapture = (window as unknown as { ImageCapture?: ImageCaptureCtor }).ImageCapture;

  const runs: unknown[] = [];
  const applyLog: unknown[] = [];
  const report: Record<string, unknown> = {
    tool: "astrostm camera diagnostics v1",
    userAgent: navigator.userAgent,
    time: new Date().toISOString(),
    supportedConstraints: navigator.mediaDevices?.getSupportedConstraints?.() ?? null,
    imageCapture: !!ImageCapture,
    runs,
    applyLog,
  };
  const renderReport = () => (reportEl.textContent = JSON.stringify(report, null, 2));
  renderReport();

  const setRunning = (on: boolean) => {
    btn("#start").disabled = on;
    for (const id of ["#stop", "#capture", "#astro"]) btn(id).disabled = !on;
    btn("#photo").disabled = !on || !ImageCapture;
  };

  async function listDevices() {
    const sel = $<HTMLSelectElement>("#device");
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
    sel.length = 1;
    for (const d of devices) sel.add(new Option(d.label || `camera ${sel.length}`, d.deviceId));
    report.devices = devices.map((d) => d.label);
  }

  async function start() {
    stop();
    const [w, h] = $<HTMLSelectElement>("#res").value.split("x").map(Number);
    const deviceId = $<HTMLSelectElement>("#device").value;
    const constraints: MediaTrackConstraints = { width: { ideal: w }, height: { ideal: h } };
    if (deviceId) constraints.deviceId = { exact: deviceId };
    else constraints.facingMode = { ideal: "environment" };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: false });
    } catch (e) {
      controls.textContent = `getUserMedia failed: ${(e as Error).message}`;
      return;
    }
    track = stream.getVideoTracks()[0]!;
    video.srcObject = stream;
    await video.play();
    await listDevices();
    setRunning(true);
    renderControls();
  }

  function stop() {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    track = null;
    setRunning(false);
  }

  function controlInput(key: string, cap: unknown, current: unknown): HTMLElement | null {
    if (key === "width" || key === "height") return null;
    if (Array.isArray(cap)) {
      const sel = document.createElement("select");
      for (const v of cap) sel.add(new Option(String(v), String(v), false, current === v));
      sel.onchange = () => apply({ [key]: sel.value });
      return sel;
    }
    if (isRange(cap)) {
      const inp = document.createElement("input");
      inp.type = "number";
      inp.min = String(cap.min);
      inp.max = String(cap.max);
      inp.step = String(cap.step ?? "any");
      inp.value = String(current ?? cap.max);
      inp.onchange = () => apply(manualFor(key, Number(inp.value)));
      return inp;
    }
    if (typeof cap === "boolean") {
      const b = document.createElement("button");
      b.textContent = "toggle";
      b.onclick = () => apply({ [key]: !current });
      return b;
    }
    return null;
  }

  function renderControls() {
    if (!track) return;
    const caps = (track.getCapabilities?.() ?? {}) as Caps;
    const settings = track.getSettings() as Caps;
    report.capabilities = caps;
    report.settings = settings;
    renderReport();
    controls.innerHTML = "";
    const table = document.createElement("table");
    table.innerHTML = "<tr><th>Control</th><th>Range / options</th><th>Current</th><th>Set</th></tr>";
    for (const key of INTERESTING) {
      const cap = caps[key];
      const tr = table.insertRow();
      tr.insertCell().textContent = key;
      const range = tr.insertCell();
      range.textContent = describeCap(cap);
      range.className = cap === undefined ? "bad" : "ok";
      tr.insertCell().textContent = String(settings[key] ?? "—");
      const input = cap === undefined ? null : controlInput(key, cap, settings[key]);
      const td = tr.insertCell();
      if (input) td.appendChild(input);
    }
    controls.appendChild(table);
    if (caps.exposureTime === undefined) {
      controls.insertAdjacentHTML("beforeend",
        `<p class="bad">No manual exposure in this browser → plate solving will rely on bright stars only (expected on iOS Safari).</p>`);
    }
  }

  async function apply(c: Caps) {
    if (!track) return;
    for (const part of splitModes(c)) {
      if (!Object.keys(part).length) continue;
      try {
        await track.applyConstraints({ advanced: [part as MediaTrackConstraintSet] });
        applyLog.push({ applied: part });
      } catch (e) {
        applyLog.push({ failed: part, error: (e as Error).message });
      }
    }
    renderControls();
  }

  async function astroPreset() {
    if (!track) return;
    const c = astroPresetFor((track.getCapabilities?.() ?? {}) as Caps);
    if (!Object.keys(c).length) {
      controls.insertAdjacentHTML("beforeend", `<p class="bad">No manual controls available to apply.</p>`);
      return;
    }
    await apply(c);
  }

  function draw(acc: Float32Array, w: number, h: number, res: DetectResult) {
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(w, h);
    stretchToRgba(acc, res, img.data);
    ctx.putImageData(img, 0, 0);
    ctx.strokeStyle = "#4cc38a";
    ctx.lineWidth = Math.max(1, w / 800);
    for (const s of res.stars) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(6, Math.sqrt(s.area) * 2), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function analyze(acc: Float32Array, w: number, h: number, frames: number, source: string, settings: Caps) {
    const sigma = Number($<HTMLInputElement>("#sigma").value) || 5;
    const t0 = performance.now();
    const res = detectStars(acc, w, h, { sigma });
    const ms = Math.round(performance.now() - t0);
    draw(acc, w, h, res);
    runs.push({
      source, frames, width: w, height: h, sigma, stars: res.stars.length,
      background: +res.background.toFixed(2), noise: +res.noise.toFixed(3), detectMs: ms,
      settings, time: new Date().toISOString(),
    });
    renderReport();
    result.innerHTML = `${res.stars.length} stars detected from ${frames} frame(s) at ${w}×${h} — ${verdict(res.stars.length)}. Detection took ${ms} ms.`;
  }

  const waitFrame = () =>
    new Promise<void>((r) => (video.requestVideoFrameCallback ? video.requestVideoFrameCallback(() => r()) : setTimeout(r, 70)));

  async function stackFrames() {
    const t = track;
    if (!t) return;
    const n = Math.max(1, Math.min(120, Number($<HTMLInputElement>("#frames").value) || 1));
    const w = video.videoWidth, h = video.videoHeight;
    const off = new OffscreenCanvas(w, h);
    const ctx = off.getContext("2d", { willReadFrequently: true })!;
    const acc = new Float32Array(w * h);
    btn("#capture").disabled = true;
    for (let i = 0; i < n; i++) {
      await waitFrame();
      ctx.drawImage(video, 0, 0, w, h);
      accumulateLuma(acc, ctx.getImageData(0, 0, w, h).data);
      result.textContent = `stacking ${i + 1}/${n}…`;
    }
    for (let i = 0; i < acc.length; i++) acc[i]! /= n;
    btn("#capture").disabled = false;
    analyze(acc, w, h, n, "video-stack", t.getSettings() as Caps);
  }

  async function photo() {
    const t = track;
    if (!t || !ImageCapture) return;
    try {
      const blob = await new ImageCapture(t).takePhoto();
      const bmp = await createImageBitmap(blob);
      const off = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = off.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(bmp, 0, 0);
      const acc = new Float32Array(bmp.width * bmp.height);
      accumulateLuma(acc, ctx.getImageData(0, 0, bmp.width, bmp.height).data);
      analyze(acc, bmp.width, bmp.height, 1, "takePhoto", t.getSettings() as Caps);
    } catch (e) {
      result.textContent = `takePhoto failed: ${(e as Error).message}`;
    }
  }

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
      $("#copied").textContent = "copied";
    } catch {
      $("#copied").textContent = "clipboard blocked — select the text below";
    }
  }

  btn("#start").onclick = start;
  btn("#stop").onclick = stop;
  btn("#astro").onclick = astroPreset;
  btn("#capture").onclick = stackFrames;
  btn("#photo").onclick = photo;
  btn("#copy").onclick = copyReport;
  setRunning(false);

  return { report, start, stop, apply, astroPreset, stackFrames, photo, copyReport };
}
