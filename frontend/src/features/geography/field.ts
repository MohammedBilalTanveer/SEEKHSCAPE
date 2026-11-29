/**
 * Field-trip geometry and models, computed only from the real elevation patches (tools/geodata, about 52 m grid).
 * Pure functions: river tracing, local frame, cross-sections and the simplified orographic rain model.
 */
import { sampleElevation, type Terrain } from "./terrain";

export type Edge = "n" | "s" | "e" | "w";
type Cell = [number, number]; // column, row

export interface FieldStop {
  id: string;
  terrain: string;
  title: string;
  place: string;
  /** What the student should notice. */
  intro: string;
  facts: string[];
  exaggeration: number;
  biome: "alpine" | "hills" | "plain" | "delta" | "desert" | "plateau" | "ghats";
  /** Rivers as [from, to]; an edge means the lowest point on that side, a pair means lon/lat. */
  rivers: { name: string; from: Edge | [number, number]; to: Edge | [number, number]; width: number }[];
}

/** Horizontal scale: one scene metre stands for ten real metres. */
export const FIELD_SCALE = 10;

export const FIELD_STOPS: FieldStop[] = [
  { id: "field:gaumukh", terrain: "field-gaumukh", title: "Gaumukh: where the river begins", place: "Gangotri glacier region, Uttarakhand", intro: "High Himalaya, about 4,000 metres up. The Bhagirathi starts here as meltwater from the Gangotri glacier. Look at the steep slopes and the narrow valley.", facts: ["ganga", "himalayas", "himalaya_ranges"], exaggeration: 1, biome: "alpine", rivers: [{ name: "Bhagirathi", from: [79.08, 30.925], to: "w", width: 2.2 }] },
  { id: "field:devprayag", terrain: "field-devprayag", title: "Devprayag: two rivers meet", place: "Confluence of the Bhagirathi and the Alaknanda", intro: "Two mountain rivers meet here in a deep valley. From this point the river is called the Ganga.", facts: ["ganga"], exaggeration: 1.2, biome: "hills", rivers: [{ name: "Bhagirathi", from: "n", to: [78.598, 30.146], width: 4 }, { name: "Alaknanda", from: "e", to: [78.598, 30.146], width: 4.5 }, { name: "Ganga", from: [78.598, 30.146], to: "w", width: 6 }] },
  { id: "field:haridwar", terrain: "field-haridwar", title: "Haridwar: out of the mountains", place: "The edge of the Shiwalik hills", intro: "The hills end here and the plain begins. The river spreads out and slows down.", facts: ["plains", "ganga", "himalaya_ranges"], exaggeration: 2, biome: "hills", rivers: [{ name: "Ganga", from: "n", to: "s", width: 11 }] },
  { id: "field:varanasi", terrain: "field-varanasi", title: "Varanasi: across the plain", place: "Middle Ganga plain", intro: "The land is almost flat. The river is wide and slow, and it bends across soil it laid down itself.", facts: ["plains"], exaggeration: 4, biome: "plain", rivers: [{ name: "Ganga", from: "s", to: "n", width: 22 }] },
  { id: "field:sundarbans", terrain: "field-sundarbans", title: "Sundarbans: the delta", place: "Ganga-Brahmaputra delta, near the Bay of Bengal", intro: "Near the sea the river splits into tidal channels between low, muddy, forested islands.", facts: ["ganga_mouth"], exaggeration: 3, biome: "delta", rivers: [{ name: "Tidal channel", from: "n", to: "s", width: 20 }, { name: "Tidal channel", from: "e", to: "s", width: 11 }, { name: "Tidal channel", from: "w", to: "s", width: 12 }] },
  { id: "field:ghats", terrain: "field-ghats", title: "Western Ghats: monsoon laboratory", place: "The escarpment near Agumbe, Karnataka", intro: "To the west the land drops steeply towards the coast; to the east lies the plateau. Start the monsoon and compare the three rain gauges.", facts: ["orographic", "sw_monsoon", "ghats"], exaggeration: 1.3, biome: "ghats", rivers: [] },
  { id: "field:thar", terrain: "field-thar", title: "Thar Desert: land of dunes", place: "Near Sam, western Rajasthan", intro: "Wind has heaped the sand into long dunes. Very little rain falls here.", facts: ["thar"], exaggeration: 3.5, biome: "desert", rivers: [] },
  { id: "field:deccan", terrain: "field-deccan", title: "Deccan Plateau", place: "Peninsular plateau, near 17 N 76 E", intro: "An old, worn surface high above the sea. Notice how gently it rolls compared with the Himalaya.", facts: ["deccan"], exaggeration: 3, biome: "plateau", rivers: [{ name: "Plateau stream", from: "n", to: "s", width: 3 }] },
];

export const FIELD_TRIPS = [
  { id: "ganga", label: "Follow the Ganga", mission: "geo_field_ganga", stops: ["field:gaumukh", "field:devprayag", "field:haridwar", "field:varanasi", "field:sundarbans"] },
  { id: "monsoon", label: "Monsoon on the Ghats", mission: "geo_field_monsoon", stops: ["field:ghats"] },
  { id: "landforms", label: "Desert, plateau, mountain", mission: "geo_field_landforms", stops: ["field:thar", "field:deccan", "field:gaumukh"] },
];

/** Local frame of a patch: scene metres with the origin at the centre, +x east, -z north. */
export function fieldFrame(t: Terrain) {
  const { west, east, south, north } = t.meta.bounds;
  const kx = (111320 * Math.cos((((south + north) / 2) * Math.PI) / 180)) / FIELD_SCALE;
  const kz = 110574 / FIELD_SCALE;
  const cLon = (west + east) / 2;
  const cLat = (south + north) / 2;
  return {
    half: [((east - west) * kx) / 2, ((north - south) * kz) / 2] as [number, number],
    toXZ: (lon: number, lat: number): [number, number] => [(lon - cLon) * kx, -(lat - cLat) * kz],
    toLonLat: (x: number, z: number): [number, number] => [cLon + x / kx, cLat - z / kz],
    cellXZ: ([c, r]: Cell): [number, number] => [(((c + 0.5) / t.meta.width - 0.5) * (east - west)) * kx, (((r + 0.5) / t.meta.height - 0.5) * (north - south)) * kz],
  };
}

const at = (t: Terrain, c: number, r: number) => t.heights[r * t.meta.width + c];

function resolve(t: Terrain, p: Edge | [number, number]): Cell {
  const { width: w, height: h, bounds: b } = t.meta;
  if (typeof p !== "string") return [Math.round(((p[0] - b.west) / (b.east - b.west)) * w - 0.5), Math.round(((b.north - p[1]) / (b.north - b.south)) * h - 0.5)];
  let best: Cell = [0, 0];
  let low = Infinity;
  for (let i = 6; i < (p === "n" || p === "s" ? w : h) - 6; i++) {
    const cell: Cell = p === "n" ? [i, 0] : p === "s" ? [i, h - 1] : p === "w" ? [0, i] : [w - 1, i];
    const v = at(t, ...cell);
    if (v < low) {
      low = v;
      best = cell;
    }
  }
  return best;
}

/**
 * Lowest-path trace through the elevation grid (Dijkstra; climbing is expensive). It approximates the river's course:
 * radar elevation at this resolution does not resolve the channel itself, and the app says so.
 */
export function traceRiver(t: Terrain, from: Edge | [number, number], to: Edge | [number, number]): Cell[] {
  const { width: w, height: h } = t.meta;
  const s = resolve(t, from);
  const e = resolve(t, to);
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of t.heights) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const k = Math.max(4, (hi - lo) / 26);
  const cost = (i: number) => Math.exp(Math.min(14, (t.heights[i] - lo) / k)) + 0.4;
  const dist = new Float64Array(w * h).fill(Infinity);
  const prev = new Int32Array(w * h).fill(-1);
  const heap: [number, number][] = [];
  const push = (d: number, i: number) => {
    heap.push([d, i]);
    let n = heap.length - 1;
    while (n && heap[(n - 1) >> 1][0] > heap[n][0]) {
      [heap[n], heap[(n - 1) >> 1]] = [heap[(n - 1) >> 1], heap[n]];
      n = (n - 1) >> 1;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let n = 0;
      for (;;) {
        const l = 2 * n + 1;
        let m = n;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1;
        if (m === n) break;
        [heap[n], heap[m]] = [heap[m], heap[n]];
        n = m;
      }
    }
    return top;
  };
  const start = s[1] * w + s[0];
  const goal = e[1] * w + e[0];
  dist[start] = 0;
  push(0, start);
  while (heap.length) {
    const [d, i] = pop();
    if (i === goal) break;
    if (d > dist[i]) continue;
    const c = i % w;
    const r = (i - c) / w;
    for (let dc = -1; dc <= 1; dc++)
      for (let dr = -1; dr <= 1; dr++) {
        if (!dc && !dr) continue;
        const nc = c + dc;
        const nr = r + dr;
        if (nc < 0 || nr < 0 || nc >= w || nr >= h) continue;
        const j = nr * w + nc;
        const nd = d + cost(j) * (dc && dr ? Math.SQRT2 : 1);
        if (nd < dist[j]) {
          dist[j] = nd;
          prev[j] = i;
          push(nd, j);
        }
      }
  }
  const path: Cell[] = [];
  for (let i = goal; i !== -1; i = prev[i]) path.push([i % w, Math.floor(i / w)]);
  return path.reverse();
}

export interface RiverPath {
  name: string;
  width: number;
  /** Scene points [x, z] and elevation in metres, smoothed and never flowing uphill. */
  pts: { x: number; z: number; m: number }[];
}

export function riverPaths(t: Terrain, stop: FieldStop): RiverPath[] {
  const f = fieldFrame(t);
  return stop.rivers.map((r) => {
    const cells = traceRiver(t, r.from, r.to);
    let pts = cells.map((c) => ({ x: f.cellXZ(c)[0], z: f.cellXZ(c)[1], m: at(t, ...c) }));
    for (let k = 0; k < 6; k++) pts = pts.map((p, i) => (i === 0 || i === pts.length - 1 ? p : { x: (pts[i - 1].x + 2 * p.x + pts[i + 1].x) / 4, z: (pts[i - 1].z + 2 * p.z + pts[i + 1].z) / 4, m: p.m }));
    let m = Infinity;
    for (const p of pts) p.m = m = Math.min(m, p.m);
    return { name: r.name, width: r.width, pts };
  });
}

/** Elevation samples along a scene line (real metres and real kilometres). */
export function crossSection(t: Terrain, a: [number, number], b: [number, number], n = 60) {
  const f = fieldFrame(t);
  const total = (Math.hypot(b[0] - a[0], b[1] - a[1]) * FIELD_SCALE) / 1000;
  return Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1);
    const m = sampleElevation(t, ...f.toLonLat(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u));
    return { km: total * u, m: Math.round(m ?? 0) };
  });
}

/**
 * Simplified orographic rain: air crosses the profile from the sea side. It sheds some moisture all the time and much
 * more while it is forced to rise; sinking air sheds almost none. Output is a relative index (largest value 100), not millimetres.
 */
export function orographicRain(heights: number[]): number[] {
  let moisture = 1;
  const rain = heights.map((h, i) => {
    const rise = i ? h - heights[i - 1] : 0;
    const rate = rise > 0 ? 0.006 + Math.min(0.12, rise * 0.0011) : rise < 0 ? 0.002 : 0.005;
    const r = moisture * rate;
    moisture -= r;
    return r;
  });
  const max = Math.max(...rain) || 1;
  return rain.map((r) => (r / max) * 100);
}

/** West-to-east transect through the Ghats patch with three gauges: coast side, crest and the plateau behind it. */
export function monsoonTransect(t: Terrain, samples = 80) {
  const row = Math.floor(t.meta.height / 2);
  const h: number[] = [];
  for (let i = 0; i < samples; i++) {
    const c = Math.round((i / (samples - 1)) * (t.meta.width - 1));
    let sum = 0;
    for (let d = -14; d <= 14; d++) sum += at(t, c, row + d);
    h.push(sum / 29);
  }
  const smooth = h.map((_, i) => {
    const w = h.slice(Math.max(0, i - 3), i + 4);
    return w.reduce((a, b) => a + b, 0) / w.length;
  });
  const rain = orographicRain(smooth);
  // The crest is the lip of the escarpment: the first place that reaches plateau height.
  const top = Math.max(...smooth);
  const crest = smooth.findIndex((v) => v >= top * 0.9);
  // Average over the land leading to each gauge, which is what a season's total reflects.
  const mean = (a: number, b: number) => rain.slice(a, b).reduce((x, y) => x + y, 0) / Math.max(1, b - a);
  const raw = { coast: mean(0, Math.round(samples * 0.14)), crest: mean(Math.max(0, crest - 14), crest + 1), lee: mean(crest + 4, samples) };
  const best = Math.max(...Object.values(raw));
  const idx = (v: number) => Math.round((v / best) * 100);
  return {
    h,
    rain,
    crest,
    gauges: {
      coast: { i: Math.round(samples * 0.1), index: idx(raw.coast) },
      crest: { i: crest, index: idx(raw.crest) },
      lee: { i: Math.round(samples * 0.85), index: idx(raw.lee) },
    },
  };
}
