import { afterEach, describe, expect, it, vi } from "vitest";
import { $, initNightMode, logTo } from "../src/ui.js";

afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.className = "";
  localStorage.clear();
});

describe("$", () => {
  it("returns elements and throws for missing ones", () => {
    document.body.innerHTML = `<p id="x">hi</p>`;
    expect($("#x").textContent).toBe("hi");
    expect(() => $("#nope")).toThrow("missing element #nope");
  });
});

describe("initNightMode", () => {
  it("works without a toggle button", () => {
    initNightMode();
    expect(document.documentElement.classList.contains("night")).toBe(false);
  });

  it("restores and persists the preference", () => {
    localStorage.setItem("astrostm.night", "1");
    document.body.innerHTML = `<button id="night"></button>`;
    initNightMode();
    expect(document.documentElement.classList.contains("night")).toBe(true);
    $("#night").click();
    expect(document.documentElement.classList.contains("night")).toBe(false);
    expect(localStorage.getItem("astrostm.night")).toBe("0");
    $("#night").click();
    expect(localStorage.getItem("astrostm.night")).toBe("1");
  });

  it("survives storage that throws (private mode)", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("denied"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("denied"); });
    document.body.innerHTML = `<button id="night"></button>`;
    initNightMode();
    $("#night").click();
    expect(document.documentElement.classList.contains("night")).toBe(true);
  });
});

describe("logTo", () => {
  it("prepends timestamped lines and caps the length", () => {
    const el = document.createElement("pre");
    const log = logTo(el);
    log("first");
    log("second");
    expect(el.textContent!.indexOf("second")).toBeLessThan(el.textContent!.indexOf("first"));
    log("x".repeat(30000));
    expect(el.textContent!.length).toBe(20000);
  });

  it("handles an element with null text", () => {
    const el = { textContent: null } as unknown as HTMLElement;
    logTo(el)("hello");
    expect(el.textContent).toContain("hello");
  });
});
