import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  astroPresetFor, describeCap, initCameraPage, isRange, manualFor, splitModes, stretchToRgba, verdict, type Caps,
} from "../src/camera.js";
import { $ } from "../src/ui.js";
import { flush, loadPage } from "./helpers.js";

// ---------- pure helpers ----------
describe("camera helpers", () => {
  it("isRange / describeCap / verdict / manualFor / splitModes", () => {
    expect(isRange({ min: 1, max: 2 })).toBe(true);
    expect(isRange(null)).toBe(false);
    expect(isRange(["a"])).toBe(false);
    expect(describeCap(undefined)).toBe("not exposed");
    expect(describeCap({ min: 1, max: 9, step: 2 })).toBe("1 … 9 (step 2)");
    expect(describeCap({ min: 1, max: 9 })).toBe("1 … 9");
    expect(describeCap(["auto", "manual"])).toBe('["auto","manual"]');
    expect(verdict(12)).toContain("enough");
    expect(verdict(6)).toContain("marginal");
    expect(verdict(1)).toContain("too few");
    expect(manualFor("exposureTime", 5)).toEqual({ exposureMode: "manual", exposureTime: 5 });
    expect(manualFor("iso", 800)).toEqual({ exposureMode: "manual", iso: 800 });
    expect(manualFor("focusDistance", 0)).toEqual({ focusMode: "manual", focusDistance: 0 });
    expect(manualFor("zoom", 2)).toEqual({ zoom: 2 });
    expect(splitModes({ focusMode: "manual", focusDistance: 0, iso: 1 })).toEqual([{ focusMode: "manual" }, { focusDistance: 0, iso: 1 }]);
  });

  it("astroPresetFor picks extremes and only what is supported", () => {
    expect(astroPresetFor({})).toEqual({});
    expect(astroPresetFor({ exposureMode: ["continuous"], focusMode: "manual" })).toEqual({});
    expect(astroPresetFor({
      exposureMode: ["continuous", "manual"], exposureTime: { min: 1, max: 5000 }, iso: { min: 50, max: 3200 },
      focusMode: ["manual"], focusDistance: { min: 0, max: 10 }, whiteBalanceMode: ["manual"],
    })).toEqual({ exposureMode: "manual", exposureTime: 5000, iso: 3200, focusMode: "manual", focusDistance: 0, whiteBalanceMode: "manual" });
  });

  it("stretchToRgba maps background→0 and bright→255", () => {
    const out = new Uint8ClampedArray(8);
    stretchToRgba(Float32Array.from([10, 1000]), { stars: [], background: 10, noise: 1, threshold: 15 }, out);
    expect([...out]).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });
});

// ---------- page ----------
type FakeTrack = {
  getCapabilities?: () => Caps; getSettings: () => Caps; applyConstraints: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>;
};

const W = 64, H = 48;
function starFrame(): Uint8ClampedArray {
  const px = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { const v = 20 + ((i * 7919) % 5); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
  for (const [sx, sy] of [[20, 20], [40, 30]] as const)
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const j = ((sy + dy) * W + sx + dx) * 4;
      px[j] = px[j + 1] = px[j + 2] = 250 - 40 * (Math.abs(dx) + Math.abs(dy));
    }
  return px;
}

function installFakes(opts: { caps?: Caps | null; settings?: Caps; imageCapture?: boolean; rvfc?: boolean; gumFails?: boolean; mediaDevices?: boolean } = {}) {
  let settings: Caps = { ...(opts.settings ?? { exposureMode: "continuous", zoom: 1 }) };
  const track: FakeTrack = {
    getSettings: () => settings,
    applyConstraints: vi.fn(async (c: { advanced: Caps[] }) => {
      if ("zoom" in c.advanced[0]! && c.advanced[0]!.zoom === "fail") throw new Error("OverconstrainedError");
      settings = { ...settings, ...c.advanced[0] };
    }),
    stop: vi.fn(),
  };
  if (opts.caps !== null) track.getCapabilities = () => opts.caps ?? {};
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] };
  const getUserMedia = vi.fn(async () => { if (opts.gumFails) throw new Error("NotAllowedError"); return stream; });
  const media = opts.mediaDevices === false ? undefined : {
    getUserMedia,
    enumerateDevices: vi.fn(async () => [
      { kind: "videoinput", deviceId: "back", label: "Back camera" },
      { kind: "videoinput", deviceId: "x", label: "" },
      { kind: "audioinput", deviceId: "mic", label: "Mic" },
    ]),
    getSupportedConstraints: () => ({ exposureTime: true }),
  };
  const clipboard = { writeText: vi.fn(async () => {}) };
  vi.stubGlobal("navigator", { ...navigator, mediaDevices: media, clipboard });

  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
  Object.defineProperty(HTMLVideoElement.prototype, "videoWidth", { configurable: true, get: () => W });
  Object.defineProperty(HTMLVideoElement.prototype, "videoHeight", { configurable: true, get: () => H });
  if (opts.rvfc) (HTMLVideoElement.prototype as unknown as Record<string, unknown>).requestVideoFrameCallback = (cb: () => void) => setTimeout(cb, 0);
  else delete (HTMLVideoElement.prototype as unknown as Record<string, unknown>).requestVideoFrameCallback;

  const ctx2d = {
    drawImage: vi.fn(), getImageData: vi.fn((_x: number, _y: number, w: number, h: number) => ({ data: w === W && h === H ? starFrame() : new Uint8ClampedArray(w * h * 4) })),
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: vi.fn(), beginPath: vi.fn(), arc: vi.fn(), stroke: vi.fn(), strokeStyle: "", lineWidth: 0,
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx2d as unknown as CanvasRenderingContext2D);
  vi.stubGlobal("OffscreenCanvas", class { constructor(public width: number, public height: number) {} getContext() { return ctx2d; } });
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: W, height: H })));
  if (opts.imageCapture) {
    vi.stubGlobal("ImageCapture", class { constructor(public t: unknown) {} takePhoto = vi.fn(async () => new Blob()); });
  } else {
    vi.stubGlobal("ImageCapture", undefined);
  }
  return { track, getUserMedia, clipboard, ctx2d, setSettings: (s: Caps) => (settings = s) };
}

const btn = (id: string) => $<HTMLButtonElement>(id);
const rows = () => [...document.querySelectorAll("#controls tr")].slice(1);
const row = (key: string) => rows().find((r) => r.firstElementChild!.textContent === key)!;

beforeEach(() => loadPage("tools/camera/index.html"));
afterEach(() => vi.useRealTimers());

describe("camera page", () => {
  it("initial state and report without mediaDevices", () => {
    installFakes({ mediaDevices: false });
    const page = initCameraPage();
    expect(page.report.supportedConstraints).toBeNull();
    expect(page.report.imageCapture).toBe(false);
    expect(btn("#start").disabled).toBe(false);
    expect(btn("#capture").disabled).toBe(true);
    expect($("#report").textContent).toContain("astrostm camera diagnostics v1");
  });

  it("start → controls table → stack frames → detect stars → copy report", async () => {
    const caps: Caps = {
      exposureMode: ["continuous", "manual"], exposureTime: { min: 1, max: 1000, step: 1 }, iso: { min: 50, max: 3200 },
      focusMode: ["manual"], focusDistance: { min: 0, max: 5 }, torch: true, width: { min: 1, max: 4000 }, frameRate: { foo: 1 },
    };
    const f = installFakes({ caps, rvfc: true, imageCapture: true });
    const page = initCameraPage();
    await page.start();
    expect(f.getUserMedia).toHaveBeenCalledWith({ video: expect.objectContaining({ facingMode: { ideal: "environment" } }), audio: false });
    expect([...$<HTMLSelectElement>("#device").options].map((o) => o.textContent)).toEqual(["Rear camera (default)", "Back camera", "camera 2"]);
    expect(btn("#photo").disabled).toBe(false);
    expect(row("exposureTime").children[1]!.textContent).toBe("1 … 1000 (step 1)");
    expect(row("whiteBalanceMode").children[1]!.textContent).toBe("not exposed");
    expect(row("width").querySelector("input")).toBeNull();      // size is read-only
    expect(row("frameRate").querySelector("input,select,button")).toBeNull(); // unknown shape
    expect($("#controls").textContent).not.toContain("No manual exposure");

    // select (array), number (range) and toggle (boolean) inputs
    const sel = row("exposureMode").querySelector("select")!;
    sel.value = "manual"; sel.dispatchEvent(new Event("change"));
    await flush();
    const iso = row("iso").querySelector("input")!;
    expect(iso.step).toBe("any");
    expect(iso.value).toBe("3200"); // no current setting → max
    iso.value = "800"; iso.dispatchEvent(new Event("change"));
    await flush();
    expect(f.track.applyConstraints).toHaveBeenCalledWith({ advanced: [{ iso: 800 }] });
    row("torch").querySelector("button")!.click();
    await flush();
    expect(f.track.getSettings().torch).toBe(true);

    $<HTMLInputElement>("#frames").value = "2";
    $<HTMLInputElement>("#sigma").value = "";
    await page.stackFrames();
    expect($("#result").textContent).toMatch(/^2 stars detected from 2 frame\(s\) at 64×48/);
    expect(f.ctx2d.arc).toHaveBeenCalledTimes(2);
    const run = (page.report.runs as Record<string, unknown>[])[0]!;
    expect(run).toMatchObject({ source: "video-stack", frames: 2, sigma: 5, stars: 2 });

    await page.photo();
    expect((page.report.runs as unknown[]).length).toBe(2);

    await page.copyReport();
    expect(f.clipboard.writeText).toHaveBeenCalled();
    expect($("#copied").textContent).toBe("copied");

    page.stop();
    expect(f.track.stop).toHaveBeenCalled();
    expect(btn("#start").disabled).toBe(false);
  });

  it("uses a chosen device, warns without manual exposure, and handles getCapabilities absence", async () => {
    const f = installFakes({ caps: null, settings: {} });
    const page = initCameraPage();
    await page.start();
    const sel = $<HTMLSelectElement>("#device");
    sel.value = "back";
    await page.start(); // restart with explicit device (stops the old stream first)
    expect(f.getUserMedia).toHaveBeenLastCalledWith({ video: expect.objectContaining({ deviceId: { exact: "back" } }), audio: false });
    expect($("#controls").textContent).toContain("No manual exposure");
    expect(btn("#photo").disabled).toBe(true); // no ImageCapture
    await page.astroPreset();
    expect($("#controls").textContent).toContain("No manual controls available");
  });

  it("getUserMedia failure is reported", async () => {
    installFakes({ gumFails: true });
    const page = initCameraPage();
    await page.start();
    expect($("#controls").textContent).toBe("getUserMedia failed: NotAllowedError");
  });

  it("astro preset applies modes then values; failures are logged", async () => {
    const f = installFakes({ caps: { exposureMode: ["manual"], exposureTime: { min: 1, max: 9 }, zoom: { min: 1, max: 5 } } });
    const page = initCameraPage();
    await page.start();
    await page.astroPreset();
    expect(f.track.applyConstraints.mock.calls.map((c) => c[0].advanced[0])).toEqual([{ exposureMode: "manual" }, { exposureTime: 9 }]);
    await page.apply({ zoom: "fail" });
    expect(page.report.applyLog).toContainEqual({ failed: { zoom: "fail" }, error: "OverconstrainedError" });
  });

  it("no-ops when not running, survives stop during apply, setTimeout frame pacing, photo failure, clipboard failure", async () => {
    const f = installFakes({ imageCapture: true });
    const page = initCameraPage();
    await page.apply({ iso: 1 });
    await page.astroPreset();
    await page.stackFrames();
    await page.photo();
    expect(f.track.applyConstraints).not.toHaveBeenCalled();

    await page.start();
    f.track.applyConstraints.mockImplementationOnce(async () => page.stop());
    await page.apply({ iso: 1 }); // renderControls after stop must not throw
    await page.start();

    $<HTMLInputElement>("#frames").value = "abc"; // → 1 frame
    await page.stackFrames(); // no rvfc → setTimeout path
    expect($("#result").textContent).toContain("from 1 frame(s)");

    vi.stubGlobal("createImageBitmap", vi.fn(async () => { throw new Error("decode error"); }));
    await page.photo();
    expect($("#result").textContent).toBe("takePhoto failed: decode error");

    f.clipboard.writeText.mockRejectedValueOnce(new Error("denied"));
    await page.copyReport();
    expect($("#copied").textContent).toContain("clipboard blocked");
  });

  it("buttons are wired to the page actions", async () => {
    const f = installFakes({ caps: {} });
    initCameraPage();
    btn("#start").click();
    await flush(); await flush(); await flush();
    expect(f.getUserMedia).toHaveBeenCalled();
    btn("#astro").click();
    btn("#copy").click();
    btn("#capture").click();
    btn("#photo").click();
    await flush();
    btn("#stop").click();
    expect(f.track.stop).toHaveBeenCalled();
  });
});
