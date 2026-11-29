export const DEG = Math.PI / 180;
export const RAD = 180 / Math.PI;

/** Normalise to [0, 360). */
export function norm360(d: number): number {
  const r = d % 360;
  return r < 0 ? r + 360 : r;
}

/** Normalise to (-180, 180]. */
export function norm180(d: number): number {
  const r = norm360(d);
  return r > 180 ? r - 360 : r;
}

export const sind = (d: number) => Math.sin(d * DEG);
export const cosd = (d: number) => Math.cos(d * DEG);
export const tand = (d: number) => Math.tan(d * DEG);
export const asind = (x: number) => Math.asin(Math.max(-1, Math.min(1, x))) * RAD;
export const atan2d = (y: number, x: number) => Math.atan2(y, x) * RAD;

/** Great-circle separation of two (lon, lat) points in degrees (haversine, stable for small angles). */
export function separationDeg(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const a = sind((lat2 - lat1) / 2) ** 2 + cosd(lat1) * cosd(lat2) * sind((lon2 - lon1) / 2) ** 2;
  return 2 * asind(Math.sqrt(a));
}
