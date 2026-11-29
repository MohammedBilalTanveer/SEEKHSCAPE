/**
 * Tour state machine shared by the conversation, the HUD and Chirag's flying companion. It never moves the player
 * on its own: guiding sets a target the companion flies to and the beacon marks; only an explicit "take me there"
 * teleports (and that is recorded as a guided jump, not as a visit).
 */
import { create } from "zustand";
import type { V3 } from "../exploration/types";
import { tourById, type GuidedTour } from "./tourCatalog";

export type TourStatus =
  | "not_started"
  | "loading_world"
  | "introducing"
  | "guiding_to_stop"
  | "explaining_stop"
  | "waiting_for_answer"
  | "paused"
  | "free_explore"
  | "completed"
  | "cancelled";

export interface GuideTarget {
  waypointId: string;
  label: string;
  pos: V3;
}

interface TourState {
  /** A tour asked for by the conversation, waiting for its world to load and the learner to press Start. */
  requested: { tourId: string; waypointId?: string | null } | null;
  tour: GuidedTour | null;
  index: number;
  status: TourStatus;
  /** Status to return to after a pause. */
  resumeTo: TourStatus | null;
  /** Where Chirag is leading right now (a tour stop, or a one-off "guide me to ..."). */
  target: GuideTarget | null;
  /** True when the learner was teleported to the current stop instead of walking there. */
  jumped: boolean;
  request: (tourId: string, waypointId?: string | null) => void;
  begin: (tourId: string, startIndex?: number) => void;
  setStatus: (s: TourStatus) => void;
  setTarget: (t: GuideTarget | null) => void;
  next: () => void;
  previous: () => void;
  pause: () => void;
  resume: () => void;
  freeExplore: () => void;
  cancel: () => void;
  reset: () => void;
}

const ACTIVE: TourStatus[] = ["introducing", "guiding_to_stop", "explaining_stop", "waiting_for_answer", "paused"];
export const isTourActive = (s: TourStatus) => ACTIVE.includes(s);

export const useTour = create<TourState>((set, get) => ({
  requested: null,
  tour: null,
  index: 0,
  status: "not_started",
  resumeTo: null,
  target: null,
  jumped: false,
  request: (tourId, waypointId) => {
    if (!tourById(tourId)) return;
    set({ requested: { tourId, waypointId: waypointId ?? null }, status: "loading_world", tour: null, target: null, index: 0 });
  },
  begin: (tourId, startIndex = 0) => {
    const tour = tourById(tourId);
    if (!tour) return;
    set({ tour, index: Math.min(Math.max(0, startIndex), tour.stops.length - 1), status: "introducing", requested: null, resumeTo: null, target: null, jumped: false });
  },
  setStatus: (status) => set({ status }),
  setTarget: (target) => set({ target }),
  next: () => {
    const { tour, index } = get();
    if (!tour) return;
    if (index + 1 >= tour.stops.length) return set({ status: "completed", target: null });
    set({ index: index + 1, status: "guiding_to_stop", jumped: false });
  },
  previous: () => {
    const { tour, index } = get();
    if (!tour) return;
    set({ index: Math.max(0, index - 1), status: "guiding_to_stop", jumped: false });
  },
  pause: () => {
    const { status } = get();
    if (isTourActive(status) && status !== "paused") set({ status: "paused", resumeTo: status });
  },
  resume: () => {
    const { status, resumeTo, tour } = get();
    if (!tour) return;
    if (status === "paused" || status === "free_explore") set({ status: resumeTo === "explaining_stop" ? "waiting_for_answer" : resumeTo ?? "guiding_to_stop", resumeTo: null });
  },
  freeExplore: () => {
    const { status } = get();
    set({ status: "free_explore", resumeTo: isTourActive(status) ? status : get().resumeTo, target: null });
  },
  cancel: () => set({ status: "cancelled", tour: null, target: null, requested: null, resumeTo: null }),
  reset: () => set({ status: "not_started", tour: null, target: null, requested: null, resumeTo: null, index: 0, jumped: false }),
}));
