/** Voice handlers of the Earth Explorer (globe, map, terrain) and of the monsoon field trip. */
import type { StoreApi } from "zustand/vanilla";
import type { Layers } from "../../components/geography/Globe";
import type { Lesson } from "../../api/types";
import type { ActionResult } from "../conversation/worldActions";
import { GANGA_POINTS, INDIA_REGIONS, RIVER_FACTS, RIVERS } from "../geography/geoData";
import { TERRAIN_REGIONS, TRANSECTS, type TerrainRegionId } from "../geography/terrain";
import { compact, done, factText, failed, guard, rejected, unsupported, type Controls, type Handlers } from "./common";
import { drawProfile, openTerrain, selectPlace, setLayer, type GeoStore } from "./stores";

export interface GeoPort {
  store: GeoStore;
  visit: (id: string) => void;
  lesson: Lesson | null;
  /** A 3D globe can be drawn on this device. */
  webgl: boolean;
}

/** Catalogue river ids are plain words; the names come from the bundled Natural Earth data. */
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\(.*\)/, "").trim().replace(/\s+/g, "-");
export const riverOf = (id: string) => RIVERS.find((r) => plain(r.name) === id);

const LAYER_NAME: Record<keyof Layers, string> = {
  borders: "country borders",
  continents: "continent tint",
  rivers: "rivers",
  regions: "regions of India",
  monsoon: "monsoon winds",
  graticule: "latitude grid",
};

export function geoHandlers(p: GeoPort): Handlers {
  const get = p.store.getState;
  /** Places are drawn on the globe or the flat map: leave the terrain view first, as the buttons do. */
  const onGlobe = () => {
    if (get().view !== "globe") p.store.setState({ view: "globe" });
    return get().flat ? "It is highlighted on the flat map." : "It is highlighted on the globe.";
  };
  const hidden = (layer: "rivers" | "regions") => (get().layers[layer] ? "" : ` The ${LAYER_NAME[layer]} layer is off.`);
  const view = (value: string): ActionResult => {
    if (value === "terrain") {
      const already = get().view === "terrain";
      if (!already) openTerrain(p.store, p.visit, get().regionId);
      return done(`The terrain view is ${already ? "already" : "now"} open.`, terrainText());
    }
    if (value === "globe" && !p.webgl) return rejected("The 3D globe cannot start on this device.", get().view === "globe" ? "The flat map is on the screen." : undefined, "Say: show the map.");
    const flat = value === "map";
    const already = get().view === "globe" && get().flat === flat;
    p.store.setState({ view: "globe", flat });
    return done(`The ${flat ? "flat map" : "globe"} is ${already ? "already" : "now"} on the screen.`);
  };
  const terrainText = () => {
    const r = TERRAIN_REGIONS.find((t) => t.id === get().regionId);
    return r ? `Region: ${r.label}. Heights are stretched ${get().exaggeration} times.` : "";
  };
  return {
    "geo.view": view,
    "geo.layer": (value, { layer }) => {
      const k = layer as keyof Layers;
      if (!Object.prototype.hasOwnProperty.call(get().layers, k)) return unsupported("That layer is not on this map.");
      if (get().view !== "globe") return rejected("Map layers belong to the globe and the map.", "The terrain view is open.", "Say: show the globe.");
      const on = value === "on";
      const already = get().layers[k] === on;
      if (!already) setLayer(p.store, p.visit, k, on);
      if (get().layers[k] !== on) return failed("The layer did not change. Please try again.");
      return done(`The ${LAYER_NAME[k]} layer is ${already ? "already" : "now"} ${value}.`, k === "monsoon" && on ? "The arrows are a schematic of the south-west monsoon, June to September." : undefined);
    },
    "geo.region": (value) => {
      const r = INDIA_REGIONS.find((x) => x.id === value);
      if (!r) return unsupported("That region is not on this map.");
      const where = onGlobe();
      selectPlace(p.store, { type: "region", id: r.id, name: r.name });
      p.store.setState({ focus: r.ring[0] });
      p.visit(`region:${r.id}`);
      return done([`${r.name}.`, factText(p.lesson, r.facts[0])].filter(Boolean).join(" "), `${where}${hidden("regions")}`);
    },
    "geo.river": (value) => {
      const r = riverOf(value);
      if (!r) return unsupported("That river is not in this map's data.");
      const where = onGlobe();
      selectPlace(p.store, { type: "river", name: r.name });
      p.store.setState({ focus: r.lines[0][Math.floor(r.lines[0].length / 2)] });
      p.visit(`river:${r.name}`);
      return done([`${r.name}.`, factText(p.lesson, RIVER_FACTS[r.name]?.[0])].filter(Boolean).join(" "), `${where}${hidden("rivers")}`);
    },
    "geo.ganga_point": (value) => {
      const pt = GANGA_POINTS[value as "source" | "mouth"];
      const where = onGlobe();
      selectPlace(p.store, { type: "point", id: pt.id, name: pt.name });
      p.store.setState({ focus: pt.lonlat });
      p.visit(pt.id);
      return done(`${pt.name}.`, where.replace("highlighted", "in the middle"));
    },
    "geo.terrain": (value) => {
      const already = get().view === "terrain" && get().regionId === value;
      if (!already) openTerrain(p.store, p.visit, value as TerrainRegionId);
      const label = TERRAIN_REGIONS.find((t) => t.id === get().regionId)?.label;
      return done(`The terrain of ${label} is ${already ? "already open" : "opening"}.`, terrainText());
    },
    "geo.profile": (value) => {
      const t = TRANSECTS[value];
      if (!t) return unsupported("That profile is not available.");
      if (get().view !== "terrain" || get().regionId !== t.region) openTerrain(p.store, p.visit, t.region);
      drawProfile(p.store, p.visit, t.id);
      return get().transectId === t.id ? done(`Elevation profile: ${t.label}.`, "It is in the mission panel.", "Where does the land rise most steeply?") : failed("The profile was not drawn. Please try again.");
    },
  };
}

export const geoControls = (p: GeoPort): Controls => guard("geo-explorer", geoHandlers(p));

export function describeGeo(p: Pick<GeoPort, "store">): Record<string, string> {
  const s = p.store.getState();
  if (s.view === "terrain")
    return compact({ view: "terrain", region: TERRAIN_REGIONS.find((t) => t.id === s.regionId)?.label, vertical_exaggeration: `${s.exaggeration}x`, profile: s.transectId ? TRANSECTS[s.transectId]?.label : s.picks.length === 2 ? "the learner's own line" : "none" });
  return compact({
    view: s.flat ? "flat map" : "globe",
    layers_on: (Object.keys(s.layers) as (keyof Layers)[]).filter((k) => s.layers[k]).join(", ") || "none",
    selected: s.selection ? `${s.selection.type}: ${s.selection.name}` : "nothing",
    river: s.activeRiver,
  });
}

// ------------------------------------------------------------------------------------------ monsoon field trip
export interface FieldPort {
  store: StoreApi<{ monsoon: boolean }>;
  /** The stop's landscape has loaded and has rain gauges. */
  hasGauges: () => boolean;
  visit: (id: string) => void;
}
export const MONSOON_LINE = { on: "The south-west monsoon arrives from the sea. Watch the wind climb the slope, then read all three gauges.", off: "The monsoon has stopped." };

/** The button and the voice both change the monsoon here. */
export function setMonsoon(p: Pick<FieldPort, "store" | "visit">, on: boolean) {
  p.store.setState({ monsoon: on });
  if (on) p.visit("sim:monsoon");
}

export function fieldHandlers(p: FieldPort): Handlers {
  return {
    "geo.monsoon": (value) => {
      const on = value === "start";
      if (!p.hasGauges()) return rejected("The landscape is still loading.", undefined, "Please ask me again in a moment.");
      if (p.store.getState().monsoon === on) return done(on ? "The monsoon is already running." : "The monsoon is not running.");
      setMonsoon(p, on);
      return p.store.getState().monsoon === on ? done(on ? MONSOON_LINE.on : MONSOON_LINE.off) : failed("The monsoon did not change. Please try again.");
    },
  };
}
export const fieldControls = (trip: string, p: FieldPort): Controls => guard(`field-${trip}`, fieldHandlers(p));
