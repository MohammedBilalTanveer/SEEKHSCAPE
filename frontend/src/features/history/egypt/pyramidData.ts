/**
 * Schematic north-south section of the Great Pyramid (Khufu), in metres.
 * x: horizontal, positive = north, 0 = centre line; y: height above the base.
 * Derived from published figures (see the lesson's sources): entrance ~17 m up the north face,
 * passages at ~26 degrees, Descending Passage ~100 m, Ascending Passage ~39 m, Grand Gallery ~47 m,
 * King's Chamber floor ~43 m. Proportions are approximate; this is an educational schematic, not a survey.
 */
export type P2 = [number, number];

export const PYRAMID = { halfBase: 115.2, height: 146.6, faceAngleDeg: 51.84 };
const faceX = (y: number) => PYRAMID.halfBase - y / Math.tan((PYRAMID.faceAngleDeg * Math.PI) / 180);
const rad = (d: number) => (d * Math.PI) / 180;
const along = (from: P2, deg: number, len: number, dir: 1 | -1): P2 => [from[0] - Math.cos(rad(deg)) * len, from[1] + dir * Math.sin(rad(deg)) * len];

export const ENTRANCE: P2 = [faceX(17), 17];
export const JUNCTION: P2 = along(ENTRANCE, 26.5, 28, -1);
export const DESC_END: P2 = along(ENTRANCE, 26.5, 100, -1);
export const SUBTERRANEAN: P2 = [2, DESC_END[1] - 0.5];
export const ASC_TOP: P2 = along(JUNCTION, 26.1, 39, 1);
export const QUEENS: P2 = [0, ASC_TOP[1]];
export const GALLERY_TOP: P2 = along(ASC_TOP, 26.3, 47, 1);
export const ANTE: P2 = [GALLERY_TOP[0] - 3, GALLERY_TOP[1] + 0.4];
export const KINGS: P2 = [GALLERY_TOP[0] - 7.6, GALLERY_TOP[1] + 0.4];

export type Status = "evidence" | "interpretation" | "debated" | "reconstruction";

export interface Segment {
  id: string;
  label: string;
  from: P2;
  to: P2;
  width: number; // passage width (m), rendered across the section
  height: number; // clear height (m)
  kind: "passage" | "gallery" | "shaft" | "uncertain" | "tunnel";
}

export const SEGMENTS: Segment[] = [
  { id: "descending", label: "Descending Passage", from: ENTRANCE, to: DESC_END, width: 1.05, height: 1.2, kind: "passage" },
  { id: "sub-passage", label: "Lower horizontal passage", from: DESC_END, to: [SUBTERRANEAN[0] + 4.5, SUBTERRANEAN[1]], width: 0.85, height: 0.9, kind: "passage" },
  { id: "ascending", label: "Ascending Passage", from: JUNCTION, to: ASC_TOP, width: 1.05, height: 1.2, kind: "passage" },
  { id: "queens-passage", label: "Horizontal passage", from: ASC_TOP, to: [QUEENS[0] + 2.9, QUEENS[1]], width: 1.05, height: 1.17, kind: "passage" },
  { id: "gallery", label: "Grand Gallery", from: ASC_TOP, to: GALLERY_TOP, width: 2.06, height: 8.6, kind: "gallery" },
  { id: "ante-passage", label: "Passage to the antechamber", from: GALLERY_TOP, to: [KINGS[0] + 2.6, KINGS[1]], width: 1.05, height: 1.1, kind: "passage" },
  { id: "well", label: "Well shaft (schematic route)", from: [ASC_TOP[0] + 0.5, ASC_TOP[1]], to: along(ENTRANCE, 26.5, 92, -1), width: 0.7, height: 0.7, kind: "shaft" },
  { id: "tunnel", label: "Visitors' tunnel (traditionally al-Ma'mun's)", from: [faceX(7), 7], to: [JUNCTION[0] + 1, JUNCTION[1]], width: 1.6, height: 1.8, kind: "tunnel" },
  { id: "nf-corridor", label: "North Face Corridor (found 2023, not accessible)", from: [faceX(21), 21], to: [faceX(21) - 9, 21], width: 2, height: 2, kind: "uncertain" },
  { id: "big-void", label: "Big Void (detected 2017; shape and purpose unknown)", from: along(ASC_TOP, 26.3, 12, 1).map((v, i) => v + (i === 1 ? 20 : 0)) as P2, to: along(ASC_TOP, 26.3, 42, 1).map((v, i) => v + (i === 1 ? 20 : 0)) as P2, width: 2, height: 8, kind: "uncertain" },
];

export interface Room {
  id: string;
  label: string;
  center: P2; // floor centre
  size: [number, number, number]; // N-S length, E-W width, height
  material: "limestone" | "granite" | "bedrock";
  gabled?: boolean;
  accessible: boolean;
}

export const ROOMS: Room[] = [
  { id: "subterranean", label: "Subterranean Chamber (unfinished)", center: SUBTERRANEAN, size: [8.4, 14.1, 4], material: "bedrock", accessible: true },
  { id: "queens", label: "'Queen's Chamber' (conventional name)", center: QUEENS, size: [5.2, 5.8, 6.2], material: "limestone", gabled: true, accessible: true },
  { id: "ante", label: "Antechamber", center: ANTE, size: [3, 1.65, 3.8], material: "granite", accessible: true },
  { id: "kings", label: "King's Chamber", center: KINGS, size: [5.2, 10.5, 5.8], material: "granite", accessible: true },
  ...[0, 1, 2, 3, 4].map((i) => ({
    id: `relieving-${i + 1}`,
    label: `Relieving chamber ${i + 1} (not open to visitors)`,
    center: [KINGS[0], KINGS[1] + 6.6 + i * 2.1] as P2,
    size: [5.2, 10.5, i === 4 ? 2.4 : 1.2] as [number, number, number],
    material: "granite" as const,
    gabled: i === 4,
    accessible: false,
  })),
];

export interface Station {
  id: string;
  label: string;
  /** Camera position (section coordinates + small lateral offset) and look-at target. */
  eye: P2;
  look: P2;
  /** Optional east-west offsets (m) for rooms whose long axis runs east-west. */
  eyeLat?: number;
  lookLat?: number;
  factIds: string[];
  direction: string;
  question?: { q: string; options: string[]; answer: number; why: string };
}

const mid = (a: P2, b: P2, t = 0.5): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export const STATIONS: Station[] = [
  {
    id: "entrance",
    label: "Original entrance (north face)",
    eye: [ENTRANCE[0] + 6, ENTRANCE[1] + 1.5],
    look: ENTRANCE,
    factIds: ["entrance", "tunnel", "nfcorridor"],
    direction: "You are outside the north face. Next: go down the Descending Passage, heading south and downwards.",
    question: { q: "On which face of the pyramid is the original entrance?", options: ["North", "South", "East"], answer: 0, why: "The original entrance is on the north face, about 17-18 m above the base." },
  },
  {
    id: "descending",
    label: "Descending Passage",
    eye: mid(ENTRANCE, JUNCTION, 0.35),
    look: mid(ENTRANCE, JUNCTION, 0.9),
    factIds: ["descending"],
    direction: "Heading south and down at about 26 degrees. Ahead: the junction with the Ascending Passage. Further down: the Subterranean Chamber.",
  },
  {
    id: "subterranean",
    label: "Subterranean Chamber",
    eye: [SUBTERRANEAN[0], SUBTERRANEAN[1] + 1.6],
    look: [SUBTERRANEAN[0], SUBTERRANEAN[1] + 1],
    eyeLat: 6,
    lookLat: -6,
    factIds: ["subterranean"],
    direction: "You are about 27 m below the base, in the bedrock. Go back up to the junction to climb into the pyramid.",
    question: { q: "What is unusual about the Subterranean Chamber?", options: ["It is unfinished", "It is made of granite", "It holds the coffer"], answer: 0, why: "It was cut into the bedrock but never finished." },
  },
  {
    id: "ascending",
    label: "Ascending Passage",
    eye: mid(JUNCTION, ASC_TOP, 0.2),
    look: mid(JUNCTION, ASC_TOP, 0.7),
    factIds: ["ascending"],
    direction: "Climbing south at about 26 degrees. Granite plugging blocks sit at the lower end. Ahead: the Grand Gallery and the passage to the 'Queen's Chamber'.",
  },
  {
    id: "queens",
    label: "'Queen's Chamber'",
    eye: [QUEENS[0], QUEENS[1] + 1.6],
    look: [QUEENS[0], QUEENS[1] + 2.4],
    eyeLat: 2.4,
    lookLat: -2.6,
    factIds: ["queens_room", "queens_name", "shafts"],
    direction: "You are at the end of the horizontal passage, near the pyramid's centre line. Go back to the foot of the Grand Gallery to climb higher.",
    question: { q: "Why is it called the 'Queen's Chamber'?", options: ["A queen was buried there", "The name was given later and is not evidence of its use", "An inscription says so"], answer: 1, why: "The name is a later convention; Egyptologists do not think a queen was buried there." },
  },
  {
    id: "gallery",
    label: "Grand Gallery",
    eye: mid(ASC_TOP, GALLERY_TOP, 0.12).map((v, i) => v + (i === 1 ? 1.2 : 0)) as P2,
    look: mid(ASC_TOP, GALLERY_TOP, 0.6).map((v, i) => v + (i === 1 ? 3 : 0)) as P2,
    factIds: ["gallery", "well", "bigvoid"],
    direction: "Look up: the corbelled roof steps inward. Climb south to the top of the gallery. Far above it lies the Big Void, detected but never entered.",
    question: { q: "How was the Big Void above the Grand Gallery found?", options: ["Explorers broke into it", "Muon imaging using cosmic-ray particles", "Old maps"], answer: 1, why: "ScanPyramids detected it in 2017 with muon imaging; its purpose is unknown." },
  },
  {
    id: "ante",
    label: "Antechamber",
    eye: [ANTE[0] + 1.4, ANTE[1] + 1.4],
    look: [KINGS[0], KINGS[1] + 1.8],
    factIds: ["antechamber"],
    direction: "Slots in the walls once held granite portcullis slabs. Continue south into the King's Chamber.",
  },
  {
    id: "kings",
    label: "King's Chamber",
    eye: [KINGS[0], KINGS[1] + 1.7],
    look: [KINGS[0], KINGS[1] + 0.8],
    eyeLat: 4.6,
    lookLat: -4,
    factIds: ["kings", "relieving"],
    direction: "The only room built of granite. Above you are five relieving chambers (shown in the section view; not open to visitors). This is the end of the route.",
    question: { q: "What was found painted in the relieving chambers above?", options: ["Khufu's name in work-gang marks", "A map of the pyramid", "Nothing at all"], answer: 0, why: "Work-gang marks including Khufu's name were found there (Vyse, 1837)." },
  },
];

export const STATION_ORDER = STATIONS.map((s) => s.id);

/** Route graph used by Next/Back and the minimap path. */
export const ROUTE_NEXT: Record<string, string[]> = {
  entrance: ["descending"],
  descending: ["ascending", "subterranean"],
  subterranean: ["descending"],
  ascending: ["gallery", "queens"],
  queens: ["gallery"],
  gallery: ["ante"],
  ante: ["kings"],
  kings: [],
};

/** Parts of a segment that are not inside an accessible chamber (so a passage never walls off a room). */
export function openIntervals(from: P2, to: P2, height = 1.2): [number, number][] {
  const inside = (t: number) => {
    const x = from[0] + (to[0] - from[0]) * t;
    const y = from[1] + (to[1] - from[1]) * t;
    // the passage's full height (floor to ceiling) must clear the room, not just its floor line
    return ROOMS.some((r) => r.accessible && Math.abs(x - r.center[0]) < r.size[0] / 2 - 0.05 && y + height > r.center[1] + 0.05 && y < r.center[1] + r.size[2]);
  };
  const out: [number, number][] = [];
  let start: number | null = null;
  const N = 200;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const free = !inside(t);
    if (free && start === null) start = t;
    if ((!free || i === N) && start !== null) {
      const end = free ? t : (i - 1) / N;
      if (end - start > 0.004) out.push([start, end]);
      start = null;
    }
  }
  return out;
}
