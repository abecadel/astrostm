import { sunPosition, toEquatorial } from "@astrostm/astro";
import { encodeMessage } from "@astrostm/protocol";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clockFromUrl, flagText, fmtDeg, initControlPage, mountName, parseHorizon, siteSummary, type ControlPage } from "../src/control.js";
import { $ } from "../src/ui.js";
import { loadPage, tick } from "./helpers.js";

const NIGHT = new Date("2026-12-21T22:00:00Z");
const NOON = new Date("2026-06-21T10:50:00Z");
const FAST = { pollMs: 20, now: () => NIGHT, sim: { azDeg: 0, altDeg: 45 } };

async function until(cond: () => boolean, ms = 3000) {
  const t0 = Date.now();
  while (!cond()) { if (Date.now() - t0 > ms) throw new Error("timeout"); await tick(10); }
}

beforeEach(() => loadPage("tools/control/index.html"));

describe("control helpers", () => {
  it("clockFromUrl / flagText / fmtDeg", () => {
    expect(clockFromUrl("?t=2026-12-21T22:00:00Z")().toISOString()).toBe("2026-12-21T22:00:00.000Z");
    expect(Math.abs(clockFromUrl("?t=garbage")().getTime() - Date.now())).toBeLessThan(1000);
    expect(Math.abs(clockFromUrl("")().getTime() - Date.now())).toBeLessThan(1000);
    expect(flagText(0)).toBe("idle");
    expect(flagText(7)).toBe("moving · tracking · limit reached");
    expect(fmtDeg(1.234)).toBe("1.23°");
    expect(mountName(0)).toBe("simulated mount");
    expect(mountName(9)).toBe("mount type 9");
    expect(siteSummary(52.2297, 21.0122, 0)).toBe("Site 52.23°N 21.01°E");
    expect(siteSummary(-33.9, -70.6, 1)).toBe("Site 33.90°S 70.60°W · horizon: 1 point");
    expect(siteSummary(10, 10, 3)).toBe("Site 10.00°N 10.00°E · horizon: 3 points");
    expect(parseHorizon("")).toEqual([]);
    expect(parseHorizon(" 0:10, 90 : 25.5; 350:-2 ")).toEqual([[0, 10], [90, 25.5], [350, -2]]);
    expect(() => parseHorizon("north:10")).toThrow('horizon point "north:10" is not az:alt');
    expect(() => parseHorizon("0:95")).toThrow("out of range");
    expect(() => parseHorizon("0:-9")).toThrow("out of range");
  });
});

describe("control page with the simulator", () => {
  let page: ControlPage;

  it("starts disconnected with the catalog loaded; actions are no-ops", async () => {
    page = initControlPage(FAST);
    expect($<HTMLSelectElement>("#target").options.length).toBeGreaterThan(10);
    expect($<HTMLButtonElement>("#stop").disabled).toBe(true);
    expect(await page.gotoTarget(0, 0, "x")).toBe(false);
    await page.stop();
    await page.poll();
    expect($("#sitesummary").textContent).toBe("Site 52.23°N 21.01°E · UTC 22:00");
    expect($("#pos").textContent).toBe("not connected");
    expect($<HTMLButtonElement>('button[data-t="ble"]').hidden).toBe(true); // jsdom has no Web Bluetooth
    expect($<HTMLButtonElement>('button[data-t="sim"]').hidden).toBe(false);
    $<HTMLInputElement>("#horizon").value = "0:10, 90:20";
    $("#horizon").dispatchEvent(new Event("input"));
    expect($("#sitesummary").textContent).toContain("horizon: 2 points");
    $<HTMLInputElement>("#horizon").value = "bad";
    $("#horizon").dispatchEvent(new Event("input"));
    expect($("#sitesummary").textContent).toBe("Site 52.23°N 21.01°E · UTC 22:00");
  });

  it("connects, shows live position, GoTo Polaris (safe) moves the mount", async () => {
    page = initControlPage(FAST);
    await page.connect("sim");
    expect($("#conn").textContent).toMatch(/^connected via Simulator/);
    expect($<HTMLButtonElement>("#goto").disabled).toBe(false);
    expect($("#pos").textContent).toBe("Az 0.00°  ·  Alt 45.00°");
    $<HTMLSelectElement>("#target").value = "polaris";
    $("#goto").click();
    await until(() => /slewing to/.test($("#verdict").textContent!));
    await until(() => $("#flags").textContent === "moving");
    await until(() => $("#flags").textContent === "idle", 8000);
    expect($("#pos").textContent).toMatch(/Alt 52\.\d\d°/); // Polaris altitude ≈ site latitude
    expect($("#conn").textContent).toBe("connected via Simulator · simulated mount · firmware 1");
    expect($("#dot").classList.contains("on")).toBe(true);
    await page.disconnect();
    expect($("#conn").textContent).toBe("disconnected");
    expect($("#pos").textContent).toBe("not connected");
    expect($("#dot").classList.contains("on")).toBe(false);
  });

  it("refuses unsafe targets locally (below horizon, near the Sun) and shows box refusals", async () => {
    page = initControlPage(FAST);
    await page.connect("sim");
    const below = toEquatorial({ azDeg: 180, altDeg: -20 }, page.site(), NIGHT);
    expect(await page.gotoTarget(below.raDeg, below.decDeg, "deep south")).toBe(false);
    expect($("#verdict").textContent).toMatch(/refused — target is below the horizon limit/);

    // Polaris is fine on its own, but not behind a tall tree to the north.
    $<HTMLInputElement>("#horizon").value = "0:60, 180:10";
    expect(await page.gotoTarget(37.95, 89.26, "Polaris")).toBe(false);
    expect($("#verdict").textContent).toMatch(/Polaris: refused — target is below the horizon limit \(52\.\d° < 5\d\.\d°\)/);
    $<HTMLInputElement>("#horizon").value = "0:sixty";
    expect(await page.gotoTarget(37.95, 89.26, "Polaris")).toBe(false);
    expect($("#verdict").textContent).toBe('Polaris: horizon point "0:sixty" is not az:alt');
    $<HTMLInputElement>("#horizon").value = "";

    const noonPage = initControlPage({ ...FAST, now: () => NOON });
    await noonPage.connect("sim");
    const sun = sunPosition(NOON);
    expect(await noonPage.gotoTarget(sun.raDeg + 2, sun.decDeg, "near Sun")).toBe(false);
    expect($("#verdict").textContent).toMatch(/from the Sun/);
    await noonPage.disconnect();
  });

  it("custom RA/Dec button, jog pad with pointer events, STOP button and Escape key", async () => {
    page = initControlPage(FAST);
    await page.connect("sim");
    $<HTMLInputElement>("#ra").value = "37.95";
    $<HTMLInputElement>("#dec").value = "89.26";
    $("#gotoCustom").click();
    await until(() => /RA 37.95 Dec 89.26: slewing/.test($("#verdict").textContent!));
    $("#stop").click();
    await until(() => /STOP/.test($("#log").textContent!));

    await until(() => $("#flags").textContent === "idle");
    const box = (page.client!.transport as unknown as { box: { jog: number[] } }).box;
    const up = $<HTMLButtonElement>('button.jog[data-axis="1"][data-dir="1"]');
    up.dispatchEvent(new Event("pointerdown"));
    await until(() => box.jog[1] === 2); // default speed 2°/s, upward
    up.dispatchEvent(new Event("pointerleave"));
    await until(() => box.jog[1] === 0);
    const left = $<HTMLButtonElement>('button.jog[data-axis="0"][data-dir="-1"]');
    $<HTMLButtonElement>('button.speed[data-rate="4"]').click();
    expect($('button.speed[data-rate="4"]').getAttribute("aria-checked")).toBe("true");
    expect($('button.speed[data-rate="2"]').getAttribute("aria-checked")).toBe("false");
    left.dispatchEvent(new Event("pointerdown"));
    await until(() => box.jog[0] === -4);
    left.dispatchEvent(new Event("pointercancel"));
    await until(() => box.jog[0] === 0);

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    await tick(50);
    expect(($("#log").textContent!.match(/STOP/g) ?? []).length).toBeGreaterThanOrEqual(2);
    await page.jog(1, 89 * 100); // runs into the box's altitude limit
    await until(() => /limit reached/.test($("#flags").textContent!));
  });

  it("reports command failures, status errors, connect failures and transport close", async () => {
    page = initControlPage(FAST);
    await page.connect("sim");
    const t = page.client!.transport;
    vi.spyOn(t, "send").mockRejectedValue(new Error("link lost"));
    await page.stop();
    expect($("#verdict").textContent).toBe("stop failed: link lost");
    await page.poll();
    expect($("#flags").textContent).toBe("status: link lost");
    t.onClose("box went away");
    await until(() => $("#conn").textContent === "disconnected");
    expect($("#log").textContent).toContain("box went away");

    // A "box" that never answers hello → connect fails cleanly.
    class Silent { static OPEN = 1; readyState = 1; binaryType = ""; onopen?: () => void; onclose?: () => void; onmessage?: () => void; onerror?: () => void;
      constructor() { setTimeout(() => this.onopen?.(), 0); } send() {} close() {} }
    vi.stubGlobal("WebSocket", Silent);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const p = page.connect("ws");
    await vi.advanceTimersByTimeAsync(2000);
    await p;
    vi.useRealTimers();
    expect($("#log").textContent).toMatch(/connect failed \(Wi-Fi WebSocket\): no reply to hello/);
    expect(page.client).toBeNull();

    // Box answers GoTo with a Nack → shown to the user.
    await page.connect("sim");
    vi.spyOn(page.client!, "command").mockRejectedValueOnce(new Error("altitude outside box limits"));
    expect(await page.gotoTarget(37.95, 89.26, "Polaris")).toBe(false);
    expect($("#verdict").textContent).toBe("GoTo Polaris failed: altitude outside box limits");
    void encodeMessage;
  });

  it("uses the site saved on the Tonight page and preselects ?target= from a Tonight link", () => {
    localStorage.setItem("astrostm.site", JSON.stringify({ latDeg: 50.0614, lonDeg: 19.9366, name: "Kraków" }));
    history.replaceState(null, "", "?target=m42");
    try {
      initControlPage(FAST);
      expect($<HTMLInputElement>("#lat").value).toBe("50.0614");
      expect($("#sitesummary").textContent).toContain("Site 50.06°N 19.94°E");
      expect($<HTMLSelectElement>("#target").value).toBe("m42");
      loadPage("tools/control/index.html");
      history.replaceState(null, "", "?target=nonsense");
      initControlPage(FAST);
      expect($<HTMLSelectElement>("#target").value).toBe("polaris"); // unknown id → first entry
    } finally {
      history.replaceState(null, "", "/");
      localStorage.clear();
    }
  });

  it("shows Bluetooth when the browser supports it", () => {
    vi.stubGlobal("navigator", { ...navigator, bluetooth: {} });
    initControlPage(FAST);
    expect($<HTMLButtonElement>('button[data-t="ble"]').hidden).toBe(false);
  });

  it("buttons: connect via data-t and geolocation success / failure", async () => {
    initControlPage(FAST);
    $<HTMLButtonElement>('button[data-t="sim"]').click();
    await until(() => /connected via Simulator/.test($("#conn").textContent!));
    vi.stubGlobal("navigator", {
      ...navigator,
      geolocation: {
        getCurrentPosition: (ok: (p: unknown) => void, fail: (e: { message: string }) => void) => {
          ok({ coords: { latitude: 50.06143, longitude: 19.93658 } });
          fail({ message: "denied" });
        },
      },
    });
    $("#geo").click();
    expect($<HTMLInputElement>("#lat").value).toBe("50.0614");
    expect($<HTMLInputElement>("#lon").value).toBe("19.9366");
    expect($("#sitesummary").textContent).toContain("Site 50.06°N 19.94°E");
    expect($("#log").textContent).toContain("location unavailable: denied");
  });
});
