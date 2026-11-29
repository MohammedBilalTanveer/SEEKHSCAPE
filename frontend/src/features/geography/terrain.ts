/**
 * Terrain data access for the regional terrain scenes.
 * Data: int16 elevation grids produced by tools/geodata/build_terrain.py from Terrain Tiles
 * (SRTM/GMTED2010/ETOPO1). Grid is equirectangular lat/lon, row 0 = north, metres.
 * Coordinate convention used everywhere in this app: [lon, lat] in degrees (never radians).
 */
export interface TerrainMeta {
  id: string;
  title: string;
  bounds: { west: number; east: number; south: number; north: number };
  width: number;
  height: number;
  min_m: number;
  max_m: number;
  grid_spacing_m_approx: number;
  elevation_source: string;
  elevation_limitations: string;
  imagery_source: string;
  attribution: string;
}

export interface Terrain {
  meta: TerrainMeta;
  heights: Int16Array;
}

export const TERRAIN_REGIONS = [
  { id: "india", label: "India overview", defaultExaggeration: 25 },
  { id: "himalaya", label: "Himalaya and Ganga plain", defaultExaggeration: 6 },
  { id: "western-ghats", label: "Western Ghats and Deccan", defaultExaggeration: 15 },
] as const;
export type TerrainRegionId = (typeof TERRAIN_REGIONS)[number]["id"] | "giza";

const cache = new Map<string, Promise<Terrain>>();

export function loadTerrain(id: TerrainRegionId, base = "/assets/geography/terrain"): Promise<Terrain> {
  if (!cache.has(id)) {
    cache.set(
      id,
      Promise.all([fetch(`${base}/${id}.json`).then((r) => r.json()), fetch(`${base}/${id}.bin`).then((r) => r.arrayBuffer())]).then(([meta, buf]) => ({
        meta: meta as TerrainMeta,
        heights: new Int16Array(buf),
      })),
    );
  }
  return cache.get(id)!;
}

/** Bilinear elevation (metres) at [lon, lat]; null outside the grid. */
export function sampleElevation(t: Terrain, lon: number, lat: number): number | null {
  const { west, east, south, north } = t.meta.bounds;
  const { width: w, height: h } = t.meta;
  if (lon < west || lon > east || lat < south || lat > north) return null;
  const fx = ((lon - west) / (east - west)) * w - 0.5;
  const fy = ((north - lat) / (north - south)) * h - 0.5;
  const x0 = Math.max(0, Math.min(w - 2, Math.floor(fx)));
  const y0 = Math.max(0, Math.min(h - 2, Math.floor(fy)));
  const ax = Math.min(1, Math.max(0, fx - x0));
  const ay = Math.min(1, Math.max(0, fy - y0));
  const at = (x: number, y: number) => t.heights[y * w + x];
  return at(x0, y0) * (1 - ax) * (1 - ay) + at(x0 + 1, y0) * ax * (1 - ay) + at(x0, y0 + 1) * (1 - ax) * ay + at(x0 + 1, y0 + 1) * ax * ay;
}

/** Great-circle distance in km between two [lon, lat] points (haversine). */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const toR = Math.PI / 180;
  const dLat = (b[1] - a[1]) * toR;
  const dLon = (b[0] - a[0]) * toR;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * toR) * Math.cos(b[1] * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export interface ProfilePoint {
  km: number;
  m: number;
  lon: number;
  lat: number;
}

/** Elevation profile along a straight line (in lon/lat space), `n` samples. */
export function elevationProfile(t: Terrain, a: [number, number], b: [number, number], n = 120): ProfilePoint[] {
  const total = distanceKm(a, b);
  const out: ProfilePoint[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const lon = a[0] + (b[0] - a[0]) * f;
    const lat = a[1] + (b[1] - a[1]) * f;
    const m = sampleElevation(t, lon, lat);
    if (m !== null) out.push({ km: total * f, m: Math.round(m), lon, lat });
  }
  return out;
}

/** Preset transects used by the missions (endpoints chosen inside each region's bounds). */
export const TRANSECTS: Record<string, { id: string; label: string; region: TerrainRegionId; a: [number, number]; b: [number, number] }> = {
  "himalaya-ns": { id: "himalaya-ns", label: "Ganga plain to the high Himalaya (south to north, 85° E)", region: "himalaya", a: [85, 25.5], b: [85, 31.5] },
  "ghats-ew": { id: "ghats-ew", label: "Arabian Sea coast across the Western Ghats to the Deccan (east-west, 13° N)", region: "western-ghats", a: [74.4, 13], b: [79.5, 13] },
  "india-ns": { id: "india-ns", label: "Deccan Plateau to the Himalaya (south to north, 80° E)", region: "india", a: [80, 12], b: [80, 35] },
};

/** Hypsometric colour ramp (metres -> rgb) for "colour by elevation". Sea is handled separately. */
export function elevationColor(m: number): [number, number, number] {
  const stops: [number, [number, number, number]][] = [
    [0, [70, 120, 70]],
    [200, [120, 160, 90]],
    [600, [200, 190, 120]],
    [1500, [170, 120, 80]],
    [3000, [140, 110, 100]],
    [5000, [200, 200, 205]],
    [7000, [250, 250, 252]],
  ];
  if (m <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) {
    if (m <= stops[i][0]) {
      const [m0, c0] = stops[i - 1];
      const [m1, c1] = stops[i];
      const f = (m - m0) / (m1 - m0);
      return [0, 1, 2].map((k) => Math.round(c0[k] + (c1[k] - c0[k]) * f)) as [number, number, number];
    }
  }
  return stops[stops.length - 1][1];
}
