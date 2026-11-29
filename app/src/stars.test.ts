import { describe, expect, it } from "vitest";
import { detectStars } from "./stars.js";

function synth(w: number, h: number, stars: { x: number; y: number; a: number }[], noise = 2, seed = 1) {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const img = new Float32Array(w * h);
  for (let i = 0; i < img.length; i++) {
    // approx. gaussian noise via sum of uniforms
    img[i] = 20 + (rnd() + rnd() + rnd() + rnd() - 2) * noise * 1.7;
  }
  for (const st of stars) {
    for (let y = Math.floor(st.y - 6); y <= st.y + 6; y++)
      for (let x = Math.floor(st.x - 6); x <= st.x + 6; x++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        img[y * w + x]! += st.a * Math.exp(-((x - st.x) ** 2 + (y - st.y) ** 2) / (2 * 1.3 ** 2));
      }
  }
  return img;
}

describe("detectStars", () => {
  it("finds synthetic stars with sub-pixel centroids and rejects hot pixels", () => {
    const truth = [
      { x: 30.3, y: 40.7, a: 200 },
      { x: 120.5, y: 60.2, a: 80 },
      { x: 200.1, y: 150.9, a: 40 },
    ];
    const w = 256, h = 192;
    const img = synth(w, h, truth);
    img[10 * w + 10] = 5000; // single hot pixel
    const res = detectStars(img, w, h);
    expect(res.stars.length).toBe(3);
    for (const t of truth) {
      const m = res.stars.find((s) => Math.hypot(s.x - t.x, s.y - t.y) < 0.3);
      expect(m, `star near ${t.x},${t.y}`).toBeDefined();
    }
    expect(res.stars[0]!.flux).toBeGreaterThan(res.stars[2]!.flux);
  });

  it("finds nothing in pure noise", () => {
    const res = detectStars(synth(200, 150, []), 200, 150);
    expect(res.stars.length).toBe(0);
  });
});
