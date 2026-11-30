import { afterEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_SITE, loadSite, saveSite } from "../src/site.js";

afterEach(() => localStorage.clear());

describe("site storage", () => {
  it("saves and loads; rejects garbage; survives storage errors", () => {
    expect(loadSite()).toBeNull();
    saveSite({ latDeg: 50.06, lonDeg: 19.94, name: "Kraków" });
    expect(loadSite()).toEqual({ latDeg: 50.06, lonDeg: 19.94, name: "Kraków" });
    localStorage.setItem("astrostm.site", JSON.stringify({ latDeg: "x", lonDeg: 1 }));
    expect(loadSite()).toBeNull();
    localStorage.setItem("astrostm.site", "{not json");
    expect(loadSite()).toBeNull();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });
    expect(() => saveSite(FALLBACK_SITE)).not.toThrow();
    expect(FALLBACK_SITE.name).toMatch(/approximate/);
  });
});
