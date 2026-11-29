/**
 * Site definitions for the India history world. Each site is a separate place with its own lesson:
 * Mohenjo-daro, Dholavira and Sanchi are never merged into one "Indus city" or one model.
 * Layouts are simplified teaching plans in metres (x east, z south). Relative positions follow the
 * sources cited in each lesson; exact outlines are approximate and labelled as such in the scenes.
 */
export type SiteId = "mohenjo-daro" | "dholavira" | "sanchi";

export const SITES: { id: SiteId; label: string; lessonId: string; region: string; material: string }[] = [
  { id: "mohenjo-daro", label: "Mohenjo-daro", lessonId: "history-india-indus", region: "Sindh (Pakistan), Indus river plain", material: "fired brick" },
  { id: "dholavira", label: "Dholavira", lessonId: "history-india-dholavira", region: "Kachchh, Gujarat", material: "stone" },
  { id: "sanchi", label: "Sanchi", lessonId: "history-india-sanchi", region: "Madhya Pradesh", material: "brick, then stone" },
];

// ------------------------------------------------------------------ Dholavira (city about 771 m x 617 m)
export type Rect = [number, number, number, number]; // x0, z0, x1, z1
export const DHOLAVIRA = {
  cityWall: [-385, -308, 385, 308] as Rect,
  zones: [
    { id: "castle", label: "Castle (citadel)", rect: [-40, 150, 80, 245] as Rect, height: 14 },
    { id: "bailey", label: "Bailey", rect: [-170, 150, -55, 245] as Rect, height: 8 },
    { id: "ground", label: "Open ground (function debated)", rect: [-140, 90, 143, 138] as Rect, height: 0 },
    { id: "middle-town", label: "Middle town", rect: [-150, -170, 150, 75] as Rect, height: 5 },
    { id: "lower-town", label: "Lower town", rect: [170, -290, 375, 290] as Rect, height: 3 },
  ],
  /** Seasonal streams: Mansar to the north, Manhar to the south (flowing roughly east to west, simplified). */
  streams: [
    { id: "mansar", label: "Mansar stream (north)", z: -370 },
    { id: "manhar", label: "Manhar stream (south)", z: 370 },
  ],
  /** Check dams across the streams, upstream (east) of the city. Positions are schematic. */
  dams: [
    { stream: "mansar", x: 450 },
    { stream: "manhar", x: 450 },
  ],
  /** Reservoirs: the largest excavated one is about 80 m x 12 m x 7 m deep; positions differ between sources. */
  reservoirs: [
    { id: "east", label: "Eastern reservoir (about 80 x 12 m, 7 m deep)", rect: [95, 160, 175, 172] as Rect, depth: 7 },
    { id: "south", label: "Southern reservoir (approximate position)", rect: [-60, 262, 60, 286] as Rect, depth: 5 },
    { id: "west", label: "Western reservoir (approximate position)", rect: [-240, 170, -195, 230] as Rect, depth: 4 },
  ],
  signboard: { x: 20, z: 148 }, // near the castle's north gate
};

export type DholaviraSeason = "monsoon" | "dry";
/** Water fill fraction for reservoirs and streams in each season (illustrative, not measured). */
export const SEASON_FILL: Record<DholaviraSeason, { reservoir: number; streamFlowing: boolean }> = {
  monsoon: { reservoir: 0.9, streamFlowing: true },
  dry: { reservoir: 0.25, streamFlowing: false },
};

// ------------------------------------------------------------------ Sanchi Great Stupa (Stupa 1)
export type SanchiPhase = "ashoka" | "shunga" | "satavahana";
export const SANCHI_PHASES: { id: SanchiPhase; label: string; period: string; fact: string }[] = [
  { id: "ashoka", label: "Ashoka's brick stupa", period: "Mauryan, 3rd century BCE", fact: "ashoka_phase" },
  { id: "shunga", label: "Enlarged in stone", period: "Shunga, 2nd century BCE", fact: "shunga_phase" },
  { id: "satavahana", label: "Gateways added", period: "Satavahana, c. 50 BCE - 1st century CE", fact: "toranas" },
];

export const SANCHI = {
  dome: { diameter: 36.6, height: 16.46 },
  /** Ashoka's dome: about half today's diameter (height scaled in proportion: an approximation). */
  ashokaDome: { diameter: 18.3, height: 8.2 },
  medhiHeight: 4.3, // approximate
  vedikaRadius: 24, // approximate
  toranaHeight: 10, // approximate ("roughly 10 m")
  /** Ashokan pillar stump: to the right (east) of the south gateway when facing it from outside. */
  pillar: { x: 9, z: 31 },
};

/** What exists in each phase. Later phases keep earlier work (the brick stupa is inside the stone casing). */
export function sanchiParts(phase: SanchiPhase) {
  const i = SANCHI_PHASES.findIndex((p) => p.id === phase);
  return {
    brickDomeVisible: i === 0,
    stoneDome: i >= 1,
    medhi: i >= 1,
    groundVedika: i >= 1,
    harmika: true,
    toranas: i >= 2,
    pillar: true,
  };
}

/** Teaching timeline across the three sites. All dates approximate; bands mark debate where it exists. */
export const SITE_TIMELINE: { site: SiteId; label: string; from: number; to: number; debated?: boolean }[] = [
  { site: "mohenjo-daro", label: "Mature Harappan city", from: -2600, to: -1900 },
  { site: "dholavira", label: "Occupation in stages from the mid-3rd millennium BCE (start and end dates debated)", from: -2500, to: -1900, debated: true },
  { site: "sanchi", label: "Ashoka's brick stupa", from: -268, to: -232 },
  { site: "sanchi", label: "Shunga enlargement in stone", from: -185, to: -100 },
  { site: "sanchi", label: "Satavahana gateways", from: -50, to: 50 },
];
