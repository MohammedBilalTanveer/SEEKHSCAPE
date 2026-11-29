/** Exploration session state shared by the 3D controller and the HUD (one store for every world). */
import { create } from "zustand";
import type { V3, Waypoint } from "./types";

export type Mode = "intro" | "explore" | "pause";
/** One major panel at a time: the mission drawer and the object inspector never stack. */
export type Panel = "none" | "mission" | "inspector";
export type Quality = "low" | "medium" | "high";
export const QUALITY: Record<Quality, { dpr: [number, number]; shadows: boolean; shadowMap: number; label: string }> = {
  low: { dpr: [0.6, 0.85], shadows: false, shadowMap: 512, label: "Low (older laptops)" },
  medium: { dpr: [0.8, 1.25], shadows: true, shadowMap: 1024, label: "Medium" },
  high: { dpr: [1, 1.75], shadows: true, shadowMap: 2048, label: "High" },
};

interface Prefs {
  quality: Quality;
  sensitivity: number;
  speed: number;
  thirdPerson: boolean;
  mouseLock: boolean;
  /** Show Chirag's flying companion in walkable worlds. */
  companion: boolean;
}
const KEY = "seekhscape.explore.v1";

/** Conservative default: very small machines start on low, everything else on medium. */
const guessQuality = (): Quality => (typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 4) <= 2 ? "low" : "medium");

function readPrefs(): Prefs {
  const base: Prefs = { quality: guessQuality(), sensitivity: 1, speed: 1, thirdPerson: false, mouseLock: true, companion: true };
  try {
    return { ...base, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return base;
  }
}

interface ExplorationState extends Prefs {
  worldId: string | null;
  /** Waypoints of the world on screen (for "take me to ..."). */
  waypoints: Waypoint[];
  mode: Mode;
  locked: boolean;
  focusedId: string | null;
  inspectingId: string | null;
  panel: Panel;
  openPanel: (p: Panel) => void;
  teleport: { pos: V3; yaw: number; pitch: number; token: number } | null;
  /** Short line under the crosshair, e.g. why an action was refused. */
  notice: string | null;
  /** A close-up activity (e.g. the workbench) has taken over the camera. */
  closeUp: boolean;
  enterWorld: (id: string) => void;
  setMode: (m: Mode) => void;
  inspect: (id: string | null) => void;
  goTo: (pos: V3, yaw: number, pitch?: number) => void;
  say: (text: string | null) => void;
  setPref: (p: Partial<Prefs>) => void;
}

let noticeTimer: ReturnType<typeof setTimeout> | undefined;

export const useExploration = create<ExplorationState>((set, get) => ({
  ...readPrefs(),
  worldId: null,
  waypoints: [],
  mode: "intro",
  locked: false,
  focusedId: null,
  inspectingId: null,
  panel: "none",
  openPanel: (panel) => set(panel === "mission" ? { panel, inspectingId: null } : panel === "none" ? { panel, inspectingId: null } : { panel }),
  teleport: null,
  notice: null,
  closeUp: false,
  enterWorld: (id) => set({ worldId: id, mode: "intro", focusedId: null, inspectingId: null, panel: "none", teleport: null, notice: null, closeUp: false }),
  setMode: (mode) => set({ mode }),
  inspect: (inspectingId) => set({ inspectingId, panel: inspectingId ? "inspector" : get().panel === "inspector" ? "none" : get().panel }),
  goTo: (pos, yaw, pitch = 0) => set({ teleport: { pos, yaw, pitch, token: (get().teleport?.token ?? 0) + 1 } }),
  say: (notice) => {
    set({ notice });
    if (noticeTimer) clearTimeout(noticeTimer);
    if (notice) noticeTimer = setTimeout(() => set({ notice: null }), 4500);
  },
  setPref: (p) => {
    set(p);
    const s = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ quality: s.quality, sensitivity: s.sensitivity, speed: s.speed, thirdPerson: s.thirdPerson, mouseLock: s.mouseLock, companion: s.companion }));
    } catch {
      /* preferences are optional */
    }
  },
}));

/** Per-frame data lives outside React so moving never re-renders the page. */
export const playerLive = { x: 0, y: 0, z: 0, yaw: 0, speed: 0 };
export const touchInput = { x: 0, y: 0, lookX: 0, lookY: 0 };
export const lockControl: { request: () => void; release: () => void; interact: () => void } = {
  request: () => undefined,
  release: () => undefined,
  interact: () => undefined,
};

export const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && Boolean(t.closest("input, textarea, select, [contenteditable=true]"));
export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
export const isTouchDevice = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches === true;
