import { describe, expect, it } from "vitest";
import { dms, findTarget, hms, TARGETS } from "../src/catalog.js";

describe("catalog", () => {
  it("converts sexagesimal and finds targets", () => {
    expect(hms(6, 0, 0)).toBe(90);
    expect(dms(-16, 30, 0)).toBe(-16.5);
    expect(dms(0, 30, 0)).toBe(0.5);
    expect(findTarget("m31")!.name).toMatch(/Andromeda/);
    expect(findTarget("nope")).toBeUndefined();
    expect(new Set(TARGETS.map((t) => t.id)).size).toBe(TARGETS.length);
    for (const t of TARGETS) {
      expect(t.raDeg).toBeGreaterThanOrEqual(0);
      expect(t.raDeg).toBeLessThan(360);
      expect(Math.abs(t.decDeg)).toBeLessThanOrEqual(90);
    }
  });
});
