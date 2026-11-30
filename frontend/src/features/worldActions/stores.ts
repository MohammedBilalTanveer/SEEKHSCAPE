/**
 * Canonical state of the history, Egypt and geography pages. One store per mounted page (created in useState), so the
 * buttons and the voice handlers change the same state and a handler can read the result back at once.
 */
import { createStore, type StoreApi } from "zustand/vanilla";
import type { Layers, Selection } from "../../components/geography/Globe";
import type { Season } from "../../components/history/EgyptScenes";
import type { LonLat } from "../geography/geoData";
import { TERRAIN_REGIONS, type TerrainRegionId } from "../geography/terrain";
import type { GizaView } from "../history/egypt/giza";
import type { DholaviraSeason, SanchiPhase } from "../history/india/sites";

export interface SiteState {
  view: "walk" | "plan";
  lifted: boolean;
  season: DholaviraSeason;
  phase: SanchiPhase;
}
export const createSiteStore = () => createStore<SiteState>(() => ({ view: "walk", lifted: false, season: "dry", phase: "satavahana" }));

export interface EgyptState {
  view: "walk" | "model";
  gizaView: GizaView;
  showVoids: boolean;
  season: Season;
}
export const createEgyptStore = () => createStore<EgyptState>(() => ({ view: "walk", gizaView: "today", showVoids: false, season: "akhet" }));

export interface GeoState {
  view: "globe" | "terrain" | "field";
  flat: boolean;
  layers: Layers;
  selection: Selection;
  activeRiver: string | null;
  focus: LonLat | null;
  regionId: TerrainRegionId;
  exaggeration: number;
  transectId: string | null;
  picks: LonLat[];
}
export type GeoStore = StoreApi<GeoState>;
export const createGeoStore = (init: Partial<GeoState> = {}): GeoStore =>
  createStore<GeoState>(() => ({
    view: "globe",
    flat: false,
    layers: { borders: true, continents: false, rivers: true, regions: true, monsoon: false, graticule: false },
    selection: null,
    activeRiver: null,
    focus: null,
    regionId: "india",
    exaggeration: 25,
    transectId: null,
    picks: [],
    ...init,
  }));

export const createFieldStore = () => createStore<{ monsoon: boolean }>(() => ({ monsoon: false }));

// ------------------------------------------------------------------ geography changes shared by the buttons and the voice
type Visit = (id: string) => void;

export const selectPlace = (store: GeoStore, selection: Selection) =>
  store.setState((s) => ({ selection, activeRiver: selection?.type === "river" ? selection.name : selection?.type === "point" ? s.activeRiver : null }));

export function setLayer(store: GeoStore, visit: Visit, layer: keyof Layers, on: boolean) {
  store.setState((s) => ({ layers: { ...s.layers, [layer]: on } }));
  if (layer === "monsoon" && on) visit("layer:monsoon");
}

export function openTerrain(store: GeoStore, visit: Visit, id: TerrainRegionId) {
  store.setState({ view: "terrain", regionId: id, exaggeration: TERRAIN_REGIONS.find((r) => r.id === id)?.defaultExaggeration ?? 10, transectId: null, picks: [] });
  visit(`terrain:${id}`);
}

export function drawProfile(store: GeoStore, visit: Visit, id: string) {
  store.setState({ transectId: id, picks: [] });
  visit(`profile:${id}`);
}
