/**
 * Geography data helpers. Country outlines and rivers: Natural Earth (public domain), bundled locally
 * (src/content/geography/naturalEarth.json). India region outlines are APPROXIMATE educational shapes
 * drawn for this lesson, not survey boundaries.
 */
import raw from "../../content/geography/naturalEarth.json";

export type LonLat = [number, number];
export interface Country {
  name: string;
  id: string;
  continent: string;
  rings: LonLat[][];
}
export interface River {
  name: string;
  lines: LonLat[][];
}

const data = raw as unknown as { source: string; countries: Country[]; rivers: River[] };
export const COUNTRIES = data.countries;
export const RIVERS = data.rivers;
export const DATA_SOURCE = data.source;

/** Make a ring's longitudes continuous across the antimeridian. */
export function unwrap(ring: LonLat[]): LonLat[] {
  const out: LonLat[] = [];
  let prev = ring[0]?.[0] ?? 0;
  let shift = 0;
  for (const [lon, lat] of ring) {
    const d = lon + shift - prev;
    if (d > 180) shift -= 360;
    else if (d < -180) shift += 360;
    const L = lon + shift;
    out.push([L, lat]);
    prev = L;
  }
  return out;
}

export function pointInRing([x, y]: LonLat, ring: LonLat[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function pointInShape(p: LonLat, rings: LonLat[][]): boolean {
  return rings.some((r) => {
    const u = unwrap(r);
    return pointInRing(p, u) || pointInRing([p[0] + 360, p[1]], u) || pointInRing([p[0] - 360, p[1]], u);
  });
}

export function findCountry(p: LonLat): Country | null {
  return COUNTRIES.find((c) => pointInShape(p, c.rings)) ?? null;
}

/** Nearest river within `maxDeg` degrees (for click-to-select on thin lines). */
export function nearestRiver(p: LonLat, maxDeg = 1.2): River | null {
  let best: { r: River; d: number } | null = null;
  for (const r of RIVERS)
    for (const line of r.lines)
      for (const [lon, lat] of line) {
        const d = Math.hypot((lon - p[0]) * Math.cos((lat * Math.PI) / 180), lat - p[1]);
        if (d < maxDeg && (!best || d < best.d)) best = { r, d };
      }
  return best?.r ?? null;
}

export const CONTINENT_COLORS: Record<string, string> = {
  Asia: "#d9b26f",
  Africa: "#c98f5b",
  Europe: "#9fb87a",
  "North America": "#a7c48a",
  "South America": "#7fb07a",
  Oceania: "#d6a77a",
  Antarctica: "#eef2f5",
  "Seven seas (open ocean)": "#c2a27a",
};

export interface Region {
  id: string;
  name: string;
  color: string;
  ring: LonLat[];
  facts: string[];
}

/** Approximate educational outlines of India's physical divisions (lon, lat). */
export const INDIA_REGIONS: Region[] = [
  {
    id: "himalayas",
    name: "Himalayas",
    color: "#f8fafc",
    facts: ["himalayas", "himalaya_ranges", "collision"],
    ring: [[73.5, 35.5], [78, 35], [81, 30.5], [85, 28.3], [88.5, 27.9], [92, 28.2], [95.5, 29.2], [97, 28.3], [95, 27.4], [92, 26.9], [88.5, 26.8], [85, 26.9], [80.5, 28.6], [77.5, 30.2], [75, 32], [73.8, 33.5]],
  },
  {
    id: "plains",
    name: "Northern (Indo-Gangetic) Plains",
    color: "#86efac",
    facts: ["plains"],
    ring: [[73.5, 31.8], [75, 31.8], [77.5, 30.1], [80.5, 28.5], [85, 26.8], [88.5, 26.6], [89.6, 25.4], [88, 23.4], [86, 24.4], [83, 24.9], [80, 25.4], [77, 26.9], [75, 29], [73.5, 30]],
  },
  {
    id: "thar",
    name: "Thar Desert",
    color: "#fcd34d",
    facts: ["thar"],
    ring: [[69.6, 27.4], [71, 29.4], [73.4, 29.9], [74.8, 28.4], [74.4, 26], [72.5, 24.9], [70.5, 25], [69.5, 26]],
  },
  {
    id: "deccan",
    name: "Deccan (Peninsular) Plateau",
    color: "#fb923c",
    facts: ["deccan"],
    ring: [[74.1, 20.6], [77, 22.4], [80.5, 22.4], [82.4, 21], [80.4, 17.2], [79.2, 14.2], [78, 12.2], [76.4, 12.2], [75.6, 14], [74.8, 17], [74.2, 19]],
  },
  {
    id: "western-ghats",
    name: "Western Ghats",
    color: "#15803d",
    facts: ["ghats", "orographic"],
    ring: [[73.3, 21], [74.1, 21], [74.7, 17], [75.6, 14], [76.6, 11.4], [77.5, 8.6], [77.1, 8.2], [76.1, 10.4], [74.9, 13.4], [73.9, 17], [73.3, 19.5]],
  },
  {
    id: "eastern-ghats",
    name: "Eastern Ghats",
    color: "#65a30d",
    facts: ["ghats"],
    ring: [[85.4, 20.8], [86.2, 20.2], [83.5, 18], [81.1, 16], [80.1, 13.5], [78.9, 11.4], [78.3, 11.8], [79.3, 13.9], [80.4, 16.5], [82.6, 18.6], [84.5, 20.1]],
  },
];

export const findRegion = (p: LonLat) => INDIA_REGIONS.find((r) => pointInRing(p, r.ring)) ?? null;

/** Ganga source and mouth markers (approximate points for orientation). */
export const GANGA_POINTS = {
  source: { id: "ganga-source", name: "Source: Gangotri glacier (Gaumukh), as the Bhagirathi", lonlat: [79.08, 30.92] as LonLat },
  mouth: { id: "ganga-mouth", name: "Mouth: Bay of Bengal, through the Ganga-Brahmaputra delta (Sundarbans)", lonlat: [88.9, 21.7] as LonLat },
};

/** South-west monsoon (June-September): schematic flow arrows for the two branches. */
export const MONSOON_ARROWS: LonLat[][] = [
  [[60, 6], [66, 10], [71, 14], [74.5, 17]],
  [[62, 4], [68, 7.5], [74, 11], [76, 12.5]],
  [[84, 6], [88, 11], [90.5, 17], [91.5, 23.5]],
  [[80, 5], [85, 9], [88.5, 15], [88.8, 21.5], [86, 25], [81, 27]],
];

export const RIVER_FACTS: Record<string, string[]> = {
  "Ganga (Ganges)": ["ganga", "ganga_mouth", "plains"],
  Brahmaputra: ["brahmaputra"],
  Indus: ["indus"],
  Nile: ["nile_amazon"],
  Amazon: ["nile_amazon"],
};

export const QUIZ_CONTINENTS = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania", "Antarctica"];
