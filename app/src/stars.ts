/**
 * Minimal star detector for plate-solving diagnostics.
 * Grey image (Float32, any scale) -> background/noise estimate -> threshold ->
 * 8-connected components -> flux-weighted centroids.
 * Good enough to count usable stars; the production extractor will live in WASM.
 */
export interface Star { x: number; y: number; flux: number; area: number; peak: number }
export interface DetectResult { stars: Star[]; background: number; noise: number; threshold: number }

export interface DetectOptions {
  sigma?: number;      // detection threshold in noise sigmas (default 5)
  minArea?: number;    // reject hot pixels (default 2)
  maxArea?: number;    // reject blobs / clouds / Moon glare (default 400)
  maxStars?: number;   // keep brightest N (default 500)
}

export function estimateBackground(img: Float32Array, step = 7): { background: number; noise: number } {
  const sample: number[] = [];
  for (let i = 0; i < img.length; i += step) sample.push(img[i]!);
  sample.sort((a, b) => a - b);
  const median = sample[sample.length >> 1] ?? 0;
  const dev = sample.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
  const mad = dev[dev.length >> 1] ?? 0;
  return { background: median, noise: Math.max(mad * 1.4826, 1e-6) };
}

export function detectStars(img: Float32Array, width: number, height: number, opts: DetectOptions = {}): DetectResult {
  const { sigma = 5, minArea = 2, maxArea = 400, maxStars = 500 } = opts;
  const { background, noise } = estimateBackground(img);
  const threshold = background + sigma * noise;
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  const stars: Star[] = [];

  for (let start = 0; start < img.length; start++) {
    if (seen[start] || img[start]! <= threshold) continue;
    let area = 0, flux = 0, sx = 0, sy = 0, peak = 0;
    let touchesEdge = false;
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop()!;
      const x = p % width, y = (p - x) / width;
      const v = img[p]! - background;
      area++; flux += v; sx += v * x; sy += v * y; if (v > peak) peak = v;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) touchesEdge = true;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const q = ny * width + nx;
          if (!seen[q] && img[q]! > threshold) { seen[q] = 1; stack.push(q); }
        }
      }
    }
    // flux > 0 is guaranteed: every member pixel is above background + sigma·noise.
    if (touchesEdge || area < minArea || area > maxArea) continue;
    stars.push({ x: sx / flux, y: sy / flux, flux, area, peak });
  }
  stars.sort((a, b) => b.flux - a.flux);
  return { stars: stars.slice(0, maxStars), background, noise, threshold };
}

/** Convert RGBA pixels (canvas ImageData) to luminance and add into an accumulator. */
export function accumulateLuma(acc: Float32Array, rgba: Uint8ClampedArray): void {
  for (let i = 0, j = 0; j < acc.length; i += 4, j++) {
    acc[j]! += 0.2126 * rgba[i]! + 0.7152 * rgba[i + 1]! + 0.0722 * rgba[i + 2]!;
  }
}
