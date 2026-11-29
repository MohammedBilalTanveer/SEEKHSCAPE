/**
 * Giza plateau site model. Monument centres are published coordinates (see the Egypt lesson sources);
 * the scene frame is local metres with the origin at the centre of Khufu's pyramid:
 * +x = east, -z = north (three.js convention), y = metres above sea level from the terrain grid.
 * Outlines marked `approximate` are teaching outlines, not surveyed plans.
 */
import { sampleElevation, type Terrain } from "../../geography/terrain";

export const ORIGIN: [number, number] = [31.13417, 29.97917]; // [lon, lat] Khufu centre
const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON = 111320 * Math.cos((ORIGIN[1] * Math.PI) / 180);

/** [lon, lat] -> local [x east, z south] metres. */
export function toLocal(lon: number, lat: number): [number, number] {
  return [(lon - ORIGIN[0]) * M_PER_DEG_LON, -(lat - ORIGIN[1]) * M_PER_DEG_LAT];
}
export function toLonLat(x: number, z: number): [number, number] {
  return [ORIGIN[0] + x / M_PER_DEG_LON, ORIGIN[1] - z / M_PER_DEG_LAT];
}

export type GizaView = "today" | "old-kingdom";

export interface PyramidSpec {
  id: "great" | "khafre" | "menkaure";
  label: string;
  lonlat: [number, number];
  base: number; // side length, metres
  heightOriginal: number;
  heightToday: number;
  facts: string[];
}

export const PYRAMIDS: PyramidSpec[] = [
  { id: "great", label: "Great Pyramid (Khufu)", lonlat: [31.13417, 29.97917], base: 230.33, heightOriginal: 146.6, heightToday: 138.5, facts: ["khufu", "size", "casing", "capstone", "orientation"] },
  { id: "khafre", label: "Pyramid of Khafre", lonlat: [31.13083, 29.97611], base: 215.25, heightOriginal: 143.5, heightToday: 136.4, facts: ["giza_group", "khafre_casing", "causeway"] },
  { id: "menkaure", label: "Pyramid of Menkaure", lonlat: [31.12833, 29.9725], base: 103.4, heightOriginal: 65, heightToday: 61, facts: ["giza_group", "menkaure_granite"] },
];

export const SPHINX = { lonlat: [31.13758, 29.97526] as [number, number], length: 73, height: 20, width: 19 };

export interface SiteMarker {
  id: string;
  label: string;
  at: [number, number]; // local x, z
  facts: string[];
  approximate?: boolean;
}

const P = (id: PyramidSpec["id"]) => toLocal(...PYRAMIDS.find((p) => p.id === id)!.lonlat);

/** Khafre's causeway: from the mortuary temple (east face) to the Valley Temple beside the Sphinx (approximate alignment). */
export function causewayLine(): [[number, number], [number, number]] {
  const k = P("khafre");
  const s = toLocal(...SPHINX.lonlat);
  return [
    [k[0] + 215.25 / 2 + 45, k[1]],
    [s[0] + 5, s[1] + 45],
  ];
}

/** Teaching outlines (approximate). Each is an axis-aligned rectangle [x0, z0, x1, z1] in local metres. */
export const AREAS = {
  westField: { label: "West Field mastabas (approximate extent)", rect: [-360, -170, -150, 80] as [number, number, number, number] },
  eastField: { label: "East Field mastabas (approximate extent)", rect: [150, -130, 290, 110] as [number, number, number, number] },
  lostCity: { label: "Heit el-Ghurab, the 'Lost City of the Pyramid Builders' (approximate outline)", rect: [150, 790, 450, 1030] as [number, number, number, number] },
};

export const SITE_MARKERS: SiteMarker[] = [
  ...PYRAMIDS.map((p) => ({ id: p.id, label: p.label, at: toLocal(...p.lonlat), facts: p.facts })),
  { id: "sphinx", label: "Great Sphinx", at: toLocal(...SPHINX.lonlat), facts: ["sphinx", "sphinx_facts"] },
  { id: "causeway", label: "Khafre's causeway", at: (() => { const [a, b] = causewayLine(); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as [number, number]; })(), facts: ["causeway"], approximate: true },
  { id: "cemeteries", label: "Mastaba fields", at: [-255, -45], facts: ["cemeteries"], approximate: true },
  { id: "workers", label: "Workers' town (Heit el-Ghurab)", at: [300, 910], facts: ["lost_city", "workers", "merer"], approximate: true },
];

/** Camera viewpoints authored for the tour. eye/target are local [x, y-above-ground, z]. */
export const VIEWPOINTS: { id: string; label: string; eye: [number, number, number]; target: [number, number, number] }[] = [
  { id: "overview", label: "Plateau overview from the south-east", eye: [900, 520, 1350], target: [-150, 0, 350] },
  { id: "sphinx-view", label: "From the Sphinx towards Khafre", eye: [420, 40, 470], target: [-322, 60, 338] },
  { id: "south-line", label: "The three pyramids in a diagonal line", eye: [-900, 260, 1300], target: [-250, 40, 350] },
  { id: "north-face", label: "North face of Khufu (original entrance side)", eye: [60, 70, -360], target: [0, 50, 0] },
];

/** Shape the pyramid should have in each view, with the evidence status of the choice. */
export function pyramidLook(p: PyramidSpec, view: GizaView) {
  const today = view === "today";
  return {
    height: today ? p.heightToday : p.heightOriginal,
    /** Fraction of the original height that is still cased (top fraction), today only. */
    casingTopFraction: today ? (p.id === "khafre" ? 1 / 3 : 0) : 1,
    /** Height of the red granite band on Menkaure (metres from the base). */
    graniteBand: p.id === "menkaure" ? (today ? 7 : 16) : 0,
    /** The apex is never modelled as a capstone: its material and form are unknown. */
    apexUnknown: !today,
  };
}

/**
 * Elevation grid in the local frame with pyramid footprints flattened. The surface model includes the
 * monuments themselves (SRTM is a surface model), so each footprint is levelled to the ground height
 * sampled just outside it before the pyramids are placed.
 */
export function gizaGround(t: Terrain) {
  const { west, east, south, north } = t.meta.bounds;
  const [x0, z1] = toLocal(west, south);
  const [x1, z0] = toLocal(east, north);
  const bases = PYRAMIDS.map((p) => {
    const [cx, cz] = toLocal(...p.lonlat);
    const r = (p.base / 2) * 1.25;
    const ring = [-1, 0, 1].flatMap((i) => [-1, 0, 1].filter((j) => i || j).map((j) => sampleElevation(t, ...toLonLat(cx + i * r, cz + j * r)) ?? 0));
    ring.sort((a, b) => a - b);
    return { cx, cz, half: (p.base / 2) * 1.15, ground: ring[Math.floor(ring.length / 2)] };
  });
  const elevation = (x: number, z: number): number => {
    for (const b of bases) if (Math.abs(x - b.cx) <= b.half && Math.abs(z - b.cz) <= b.half) return b.ground;
    for (const b of bases) {
      // blend a 30 m skirt around each levelled footprint
      const d = Math.max(Math.abs(x - b.cx), Math.abs(z - b.cz)) - b.half;
      if (d > 0 && d < 30) {
        const raw = sampleElevation(t, ...toLonLat(x, z)) ?? b.ground;
        return b.ground + (raw - b.ground) * (d / 30);
      }
    }
    return sampleElevation(t, ...toLonLat(x, z)) ?? bases[0].ground;
  };
  return { extent: { x0, x1, z0, z1 }, elevation, baseOf: (id: PyramidSpec["id"]) => bases[PYRAMIDS.findIndex((p) => p.id === id)].ground };
}

/** Approximate dates, conventional (Shaw, Oxford History of Ancient Egypt) chronology; specialists differ by decades. */
export const EGYPT_TIMELINE = [
  { label: "Early Dynastic Period", from: -3100, to: -2686 },
  { label: "Old Kingdom", from: -2686, to: -2181 },
  { label: "Khufu's reign", from: -2589, to: -2566 },
  { label: "Khafre's reign", from: -2558, to: -2532 },
  { label: "Menkaure's reign", from: -2532, to: -2503 },
] as const;

