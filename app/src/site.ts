import type { Site } from "@astrostm/astro/coords";

export const FALLBACK_SITE: Site & { name: string } = { latDeg: 52.2297, lonDeg: 21.0122, name: "Warsaw (approximate)" };
const KEY = "astrostm.site";

export interface SavedSite extends Site { name: string }

export function loadSite(): SavedSite | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as SavedSite;
    return Number.isFinite(s.latDeg) && Number.isFinite(s.lonDeg) ? s : null;
  } catch {
    return null;
  }
}

export function saveSite(s: SavedSite): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ }
}
