import { $, initNightMode } from "./ui.js";
import { accumulateLuma, detectStars, type DetectResult } from "./stars.js";

initNightMode();

type Caps = Record<string, unknown>;
type RangeCap = { min: number; max: number; step?: number };

const video = $<HTMLVideoElement>("#video");
const canvas = $<HTMLCanvasElement>("#canvas");
const controls = $("#controls");
const reportEl = $("#report");
let stream: MediaStream | null = null;
let track: MediaStreamTrack | null = null;

const report: Record<string, unknown> = {
  tool: "astrostm camera diagnostics v1",
  userAgent: navigator.userAgent,
  time: new Date().toISOString(),
  supportedConstraints: navigator.mediaDevices?.getSupportedConstraints?.() ?? null,
  imageCapture: "ImageCapture" in window,
  runs: [] as unknown[],
};
const renderReport = () => (reportEl.textContent = JSON.stringify(report, null, 2));
renderReport();

const isRange = (v: unknown): v is RangeCap =>
  typeof v === "object" && v !== null && "min" in v && "max" in v;

async function listDevices() {
  const sel = $<HTMLSelectElement>("#device");
  const devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
  sel.length = 1;
  for (const d of devices) {
    const o = document.createElement("option");
    o.value = d.deviceId;
    o.textContent = d.label || `camera ${sel.length}`;
    sel.appendChild(o);
  }
  report.devices = devices.map((d) => d.label);
}

async function start() {
  stop();
  const [w, h] = $<HTMLSelectElement>("#res").value.split("x").map(Number);
  const deviceId = $<HTMLSelectElement>("#device").value;
  const video_: MediaTrackConstraints = { width: { ideal: w }, height: { ideal: h } };
  if (deviceId) video_.deviceId = { exact: deviceId };
  else video_.facingMode = { ideal: "environment" };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: video_, audio: false });
  } catch (e) {
    controls.textContent = `getUserMedia failed: ${(e as Error).message}`;
    return;
  }
  track = stream.getVideoTracks()[0] ?? null;
  video.srcObject = stream;
  await video.play();
  await listDevices();
  for (const id of ["#stop", "#capture", "#astro"]) $<HTMLButtonElement>(id).disabled = false;
  $<HTMLButtonElement>("#photo").disabled = !("ImageCapture" in window);
  $<HTMLButtonElement>("#start").disabled = true;
  renderControls();
}

function stop() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  track = null;
  $<HTMLButtonElement>("#start").disabled = false;
  for (const id of ["#stop", "#capture", "#astro", "#photo"]) $<HTMLButtonElement>(id).disabled = true;
}

const INTERESTING = ["exposureMode", "exposureTime", "exposureCompensation", "iso", "focusMode",
  "focusDistance", "whiteBalanceMode", "colorTemperature", "zoom", "frameRate", "width", "height", "torch"];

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
    const tr = document.createElement("tr");
    const has = cap !== undefined;
    tr.innerHTML = `<td>${key}</td><td class="${has ? "ok" : "bad"}">${
      !has ? "not exposed" : isRange(cap) ? `${cap.min} … ${cap.max}${cap.step ? ` (step ${cap.step})` : ""}` : JSON.stringify(cap)
    }</td><td>${settings[key] ?? "—"}</td>`;
    const td = document.createElement("td");
    if (has && key !== "width" && key !== "height") {
      if (Array.isArray(cap)) {
        const sel = document.createElement("select");
        for (const v of cap) sel.add(new Option(String(v), String(v), false, settings[key] === v));
        sel.onchange = () => apply({ [key]: sel.value });
        td.appendChild(sel);
      } else if (isRange(cap)) {
        const inp = document.createElement("input");
        inp.type = "number"; inp.min = String(cap.min); inp.max = String(cap.max);
        inp.step = String(cap.step ?? "any"); inp.value = String(settings[key] ?? cap.max);
        inp.style.width = "110px";
        inp.onchange = () => apply(manualFor(key, Number(inp.value)));
        td.appendChild(inp);
      } else if (typeof cap === "boolean") {
        const b = document.createElement("button");
        b.textContent = "toggle";
        b.onclick = () => apply({ [key]: !settings[key] });
        td.appendChild(b);
      }
    }
    tr.appendChild(td);
    table.appendChild(tr);
  }
  controls.appendChild(table);
  if (caps.exposureTime === undefined) {
    const p = document.createElement("p");
    p.className = "bad";
    p.textContent = "No manual exposure in this browser → plate solving will rely on bright stars only (expected on iOS Safari).";
    controls.appendChild(p);
  }
}

/** Manual value constraints need the matching *Mode set to manual first (Chrome requires separate calls). */
function manualFor(key: string, value: number): Caps {
  if (key === "exposureTime" || key === "iso") return { exposureMode: "manual", [key]: value };
  if (key === "focusDistance") return { focusMode: "manual", focusDistance: value };
  return { [key]: value };
}

async function apply(c: Caps) {
  if (!track) return;
  const log: unknown[] = [];
  // Apply mode keys first, then values, as separate calls (Chrome quirk).
  const modes = Object.fromEntries(Object.entries(c).filter(([k]) => k.endsWith("Mode")));
  const values = Object.fromEntries(Object.entries(c).filter(([k]) => !k.endsWith("Mode")));
  for (const part of [modes, values]) {
    if (!Object.keys(part).length) continue;
    try {
      await track.applyConstraints({ advanced: [part as MediaTrackConstraintSet] });
      log.push({ applied: part });
    } catch (e) {
      log.push({ failed: part, error: (e as Error).message });
    }
  }
  (report.applyLog = (report.applyLog as unknown[] | undefined) ?? []).push(...log);
  renderControls();
}

async function astroPreset() {
  if (!track) return;
  const caps = (track.getCapabilities?.() ?? {}) as Caps;
  const c: Caps = {};
  if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes("manual")) c.exposureMode = "manual";
  if (isRange(caps.exposureTime)) c.exposureTime = caps.exposureTime.max;
  if (isRange(caps.iso)) c.iso = caps.iso.max;
  if (Array.isArray(caps.focusMode) && caps.focusMode.includes("manual")) c.focusMode = "manual";
  if (isRange(caps.focusDistance)) c.focusDistance = caps.focusDistance.min; // 0 = infinity on most devices
  if (Array.isArray(caps.whiteBalanceMode) && caps.whiteBalanceMode.includes("manual")) c.whiteBalanceMode = "manual";
  if (!Object.keys(c).length) {
    controls.insertAdjacentHTML("beforeend", `<p class="bad">No manual controls available to apply.</p>`);
    return;
  }
  await apply(c);
}

function analyze(acc: Float32Array, w: number, h: number, frames: number, source: string) {
  const sigma = Number($<HTMLInputElement>("#sigma").value) || 5;
  const t0 = performance.now();
  const res: DetectResult = detectStars(acc, w, h, { sigma });
  const ms = performance.now() - t0;
  draw(acc, w, h, res);
  const summary = {
    source, frames, width: w, height: h, sigma, stars: res.stars.length,
    background: +res.background.toFixed(2), noise: +res.noise.toFixed(3), detectMs: Math.round(ms),
    settings: track?.getSettings(), time: new Date().toISOString(),
  };
  (report.runs as unknown[]).push(summary);
  renderReport();
  const verdict = res.stars.length >= 10 ? `<span class="ok">enough for a wide-field solve (≥10)</span>`
    : res.stars.length >= 5 ? `<span>marginal (5–9)</span>` : `<span class="bad">too few (&lt;5)</span>`;
  $("#result").innerHTML = `${res.stars.length} stars detected from ${frames} frame(s) at ${w}×${h} — ${verdict}. Detection took ${Math.round(ms)} ms.`;
}

function draw(acc: Float32Array, w: number, h: number, res: DetectResult) {
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  // simple stretch: background -> 0, background + 25σ -> 255
  const lo = res.background, hi = res.background + 25 * res.noise;
  for (let i = 0, j = 0; i < acc.length; i++, j += 4) {
    const v = Math.max(0, Math.min(255, ((acc[i]! - lo) / (hi - lo)) * 255));
    img.data[j] = img.data[j + 1] = img.data[j + 2] = v;
    img.data[j + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = "#4cc38a";
  ctx.lineWidth = Math.max(1, w / 800);
  for (const s of res.stars) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(6, Math.sqrt(s.area) * 2), 0, Math.PI * 2);
    ctx.stroke();
  }
}

async function stackFrames() {
  if (!track) return;
  const n = Math.max(1, Math.min(120, Number($<HTMLInputElement>("#frames").value) || 1));
  const w = video.videoWidth, h = video.videoHeight;
  const off = new OffscreenCanvas(w, h);
  const ctx = off.getContext("2d", { willReadFrequently: true })!;
  const acc = new Float32Array(w * h);
  const btn = $<HTMLButtonElement>("#capture");
  btn.disabled = true;
  const waitFrame = () =>
    new Promise<void>((r) =>
      "requestVideoFrameCallback" in video
        ? (video as HTMLVideoElement & { requestVideoFrameCallback(cb: () => void): void }).requestVideoFrameCallback(() => r())
        : setTimeout(r, 70),
    );
  for (let i = 0; i < n; i++) {
    await waitFrame();
    ctx.drawImage(video, 0, 0, w, h);
    accumulateLuma(acc, ctx.getImageData(0, 0, w, h).data);
    $("#result").textContent = `stacking ${i + 1}/${n}…`;
  }
  for (let i = 0; i < acc.length; i++) acc[i]! /= n;
  btn.disabled = false;
  analyze(acc, w, h, n, "video-stack");
}

async function photo() {
  if (!track || !("ImageCapture" in window)) return;
  try {
    const IC = (window as unknown as { ImageCapture: new (t: MediaStreamTrack) => { takePhoto(): Promise<Blob> } }).ImageCapture;
    const ic = new IC(track);
    const blob: Blob = await ic.takePhoto();
    const bmp = await createImageBitmap(blob);
    const off = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = off.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bmp, 0, 0);
    const acc = new Float32Array(bmp.width * bmp.height);
    accumulateLuma(acc, ctx.getImageData(0, 0, bmp.width, bmp.height).data);
    analyze(acc, bmp.width, bmp.height, 1, "takePhoto");
  } catch (e) {
    $("#result").textContent = `takePhoto failed: ${(e as Error).message}`;
  }
}

$("#start").onclick = start;
$("#stop").onclick = stop;
$("#astro").onclick = astroPreset;
$("#capture").onclick = stackFrames;
$("#photo").onclick = photo;
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText(JSON.stringify(report, null, 2));
    $("#copied").textContent = "copied";
  } catch {
    $("#copied").textContent = "clipboard blocked — select the text below";
  }
};
