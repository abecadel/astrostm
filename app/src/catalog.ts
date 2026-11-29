/** Small built-in target list (J2000). Full catalogs (OpenNGC, BSC) come later as data packs. */
export interface Target { id: string; name: string; kind: "star" | "galaxy" | "nebula" | "cluster"; raDeg: number; decDeg: number }

export const hms = (h: number, m: number, s: number) => (h + m / 60 + s / 3600) * 15;
export const dms = (d: number, m: number, s: number) => Math.sign(d || 1) * (Math.abs(d) + m / 60 + s / 3600);

export const TARGETS: Target[] = [
  { id: "polaris", name: "Polaris", kind: "star", raDeg: hms(2, 31, 49.1), decDeg: dms(89, 15, 51) },
  { id: "vega", name: "Vega", kind: "star", raDeg: hms(18, 36, 56.3), decDeg: dms(38, 47, 1) },
  { id: "capella", name: "Capella", kind: "star", raDeg: hms(5, 16, 41.4), decDeg: dms(45, 59, 53) },
  { id: "arcturus", name: "Arcturus", kind: "star", raDeg: hms(14, 15, 39.7), decDeg: dms(19, 10, 57) },
  { id: "deneb", name: "Deneb", kind: "star", raDeg: hms(20, 41, 25.9), decDeg: dms(45, 16, 49) },
  { id: "altair", name: "Altair", kind: "star", raDeg: hms(19, 50, 47.0), decDeg: dms(8, 52, 6) },
  { id: "betelgeuse", name: "Betelgeuse", kind: "star", raDeg: hms(5, 55, 10.3), decDeg: dms(7, 24, 25) },
  { id: "sirius", name: "Sirius", kind: "star", raDeg: hms(6, 45, 8.9), decDeg: dms(-16, 42, 58) },
  { id: "m31", name: "M31 Andromeda Galaxy (Galaktyka Andromedy)", kind: "galaxy", raDeg: hms(0, 42, 44.3), decDeg: dms(41, 16, 9) },
  { id: "m42", name: "M42 Orion Nebula (Mgławica Oriona)", kind: "nebula", raDeg: hms(5, 35, 17.3), decDeg: dms(-5, 23, 28) },
  { id: "m45", name: "M45 Pleiades (Plejady)", kind: "cluster", raDeg: hms(3, 47, 24), decDeg: dms(24, 7, 0) },
  { id: "m13", name: "M13 Hercules Cluster", kind: "cluster", raDeg: hms(16, 41, 41.2), decDeg: dms(36, 27, 35) },
  { id: "m57", name: "M57 Ring Nebula", kind: "nebula", raDeg: hms(18, 53, 35.1), decDeg: dms(33, 1, 45) },
  { id: "m81", name: "M81 Bode's Galaxy", kind: "galaxy", raDeg: hms(9, 55, 33.2), decDeg: dms(69, 3, 55) },
  { id: "ngc869", name: "NGC 869/884 Double Cluster (Gromada Podwójna)", kind: "cluster", raDeg: hms(2, 20, 0), decDeg: dms(57, 8, 0) },
];

export const findTarget = (id: string) => TARGETS.find((t) => t.id === id);
