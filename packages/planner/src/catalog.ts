/**
 * Built-in showpiece list (J2000). Magnitudes and sizes are approximate (rounded literature
 * values) and will be replaced by the OpenNGC data pack (CC BY-SA, shipped separately).
 */
export type Kind = "star" | "galaxy" | "nebula" | "planetary" | "cluster" | "globular";
export interface Target {
  id: string;
  name: string;
  kind: Kind;
  raDeg: number;
  decDeg: number;
  mag: number;
  /** Major / minor axis in arcmin (0 for stars). */
  sizeArcmin: [number, number];
  /** Popularity tier: showpiece 1.0 · other Messier 0.7 · bright star 0.4 (alignment aid, not a "tonight" pick). */
  fame: number;
}

export const hms = (h: number, m: number, s: number) => (h + m / 60 + s / 3600) * 15;
export const dms = (d: number, m: number, s: number) => Math.sign(d || 1) * (Math.abs(d) + m / 60 + s / 3600);

const t = (id: string, name: string, kind: Kind, ra: number, dec: number, mag: number, size: [number, number], fame: number): Target =>
  ({ id, name, kind, raDeg: ra, decDeg: dec, mag, sizeArcmin: size, fame });

export const TARGETS: Target[] = [
  t("polaris", "Polaris", "star", hms(2, 31, 49.1), dms(89, 15, 51), 2.0, [0, 0], 0.4),
  t("vega", "Vega", "star", hms(18, 36, 56.3), dms(38, 47, 1), 0.0, [0, 0], 0.4),
  t("capella", "Capella", "star", hms(5, 16, 41.4), dms(45, 59, 53), 0.1, [0, 0], 0.4),
  t("arcturus", "Arcturus", "star", hms(14, 15, 39.7), dms(19, 10, 57), -0.05, [0, 0], 0.4),
  t("deneb", "Deneb", "star", hms(20, 41, 25.9), dms(45, 16, 49), 1.25, [0, 0], 0.4),
  t("altair", "Altair", "star", hms(19, 50, 47.0), dms(8, 52, 6), 0.76, [0, 0], 0.4),
  t("betelgeuse", "Betelgeuse", "star", hms(5, 55, 10.3), dms(7, 24, 25), 0.5, [0, 0], 0.4),
  t("sirius", "Sirius", "star", hms(6, 45, 8.9), dms(-16, 42, 58), -1.46, [0, 0], 0.4),
  t("m31", "M31 Andromeda Galaxy (Galaktyka Andromedy)", "galaxy", hms(0, 42, 44.3), dms(41, 16, 9), 3.4, [190, 60], 1),
  t("m33", "M33 Triangulum Galaxy", "galaxy", hms(1, 33, 50.9), dms(30, 39, 37), 5.7, [70, 40], 0.7),
  t("m42", "M42 Orion Nebula (Mgławica Oriona)", "nebula", hms(5, 35, 17.3), dms(-5, 23, 28), 4.0, [85, 60], 1),
  t("m1", "M1 Crab Nebula", "nebula", hms(5, 34, 31.9), dms(22, 0, 52), 8.4, [6, 4], 0.7),
  t("m45", "M45 Pleiades (Plejady)", "cluster", hms(3, 47, 24), dms(24, 7, 0), 1.6, [110, 110], 1),
  t("m44", "M44 Beehive Cluster (Żłóbek)", "cluster", hms(8, 40, 24), dms(19, 40, 0), 3.1, [95, 95], 1),
  t("m35", "M35", "cluster", hms(6, 9, 0), dms(24, 21, 0), 5.3, [28, 28], 0.7),
  t("ngc869", "NGC 869/884 Double Cluster (Gromada Podwójna)", "cluster", hms(2, 20, 0), dms(57, 8, 0), 4.3, [60, 30], 0.8),
  t("m13", "M13 Hercules Cluster", "globular", hms(16, 41, 41.2), dms(36, 27, 35), 5.8, [20, 20], 1),
  t("m92", "M92", "globular", hms(17, 17, 7.3), dms(43, 8, 9), 6.4, [14, 14], 0.7),
  t("m3", "M3", "globular", hms(13, 42, 11.6), dms(28, 22, 38), 6.2, [18, 18], 0.7),
  t("m57", "M57 Ring Nebula", "planetary", hms(18, 53, 35.1), dms(33, 1, 45), 8.8, [1.4, 1], 1),
  t("m27", "M27 Dumbbell Nebula", "planetary", hms(19, 59, 36.3), dms(22, 43, 16), 7.5, [8, 6], 1),
  t("m81", "M81 Bode's Galaxy", "galaxy", hms(9, 55, 33.2), dms(69, 3, 55), 6.9, [27, 14], 0.7),
  t("m51", "M51 Whirlpool Galaxy", "galaxy", hms(13, 29, 52.7), dms(47, 11, 43), 8.4, [11, 7], 0.7),
];

export const findTarget = (id: string) => TARGETS.find((x) => x.id === id);
