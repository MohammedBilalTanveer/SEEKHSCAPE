/** Voice handlers of the Indian history sites and of ancient Egypt. Same stores and panels as the buttons. */
import type { StoreApi } from "zustand/vanilla";
import type { Season } from "../../components/history/EgyptScenes";
import type { ActionResult } from "../conversation/worldActions";
import { lockControl, useExploration } from "../exploration/explorationStore";
import { SANCHI_PHASES, type DholaviraSeason, type SanchiPhase, type SiteId } from "../history/india/sites";
import type { GizaView } from "../history/egypt/giza";
import { compact, done, factText, failed, guard, inspectedTitle, inspectObject, unsupported, type Controls, type Handlers, type InspectPort } from "./common";
import type { EgyptState, SiteState } from "./stores";

// ------------------------------------------------------------------------------------------ Indian history
export interface SitePort extends InspectPort {
  site: SiteId;
  store: StoreApi<SiteState>;
}

export const SEASON_LINE: Record<DholaviraSeason, string> = {
  monsoon: "Monsoon: the streams flow, the dams divert water, and the reservoirs fill.",
  dry: "Dry season: the streams are dry. The city relies on the water stored in its reservoirs.",
};
export const phaseLine = (p: Pick<SitePort, "lesson">, phase: SanchiPhase) => {
  const ph = SANCHI_PHASES.find((x) => x.id === phase)!;
  return `${ph.label}, ${ph.period}. ${factText(p.lesson, ph.fact) ?? ""}`.trim();
};

export function siteHandlers(p: SitePort): Handlers {
  const get = p.store.getState;
  const plan = (value: string): ActionResult => {
    const what = p.site === "mohenjo-daro" ? "plan view" : "overview model";
    const want = value === "show" ? "plan" : "walk";
    const already = get().view === want;
    p.store.setState({ view: want });
    if (get().view !== want) return failed("The view did not change. Please try again.");
    return want === "plan" ? done(`The ${what} is ${already ? "already" : "now"} on the screen.`, undefined, already ? undefined : "Say hide it to go back to walking.") : done(already ? "You are already in the walking view." : `The ${what} is closed. You are back in the walking view.`);
  };
  return {
    "mohenjo.inspect": (v) => inspectObject(p, v),
    "dholavira.inspect": (v) => inspectObject(p, v),
    "sanchi.inspect": (v) => inspectObject(p, v),
    "mohenjo.plan": plan,
    "dholavira.plan": plan,
    "sanchi.plan": plan,
    "mohenjo.drain_covers": (v) => {
      const want = v === "lift";
      if (get().lifted === want) return done(want ? "The drain covers are already lifted." : "The drain covers are already in place.");
      p.store.setState({ lifted: want });
      if (get().lifted !== want) return failed("The drain covers did not move. Please try again.");
      if (!want) return done("The covers are back in place.");
      const seen = inspectObject(p, "drain");
      return done("The drain covers are lifted.", seen.status === "completed" ? seen.say : undefined);
    },
    "dholavira.season": (v) => {
      const s = v as DholaviraSeason;
      const already = get().season === s;
      p.store.setState({ season: s });
      p.visit(`season:${s}`);
      return get().season === s ? done(already ? `The model already shows the ${s === "dry" ? "dry season" : "monsoon"}.` : SEASON_LINE[s]) : failed("The season did not change. Please try again.");
    },
    "sanchi.phase": (v) => {
      const ph = v as SanchiPhase;
      const already = get().phase === ph;
      p.store.setState({ phase: ph });
      p.visit(`phase:${ph}`);
      return get().phase === ph ? done(already ? `The model already shows this phase: ${phaseLine(p, ph)}` : phaseLine(p, ph)) : failed("The building phase did not change. Please try again.");
    },
  };
}

export const siteControls = (p: SitePort): Controls => guard(p.site, siteHandlers(p));

export function describeSite(p: SitePort, next: string | null): Record<string, string> {
  const s = p.store.getState();
  return compact({
    site: p.site,
    view: s.view === "walk" ? "walking" : "plan or overview model",
    drain_covers: p.site === "mohenjo-daro" && (s.lifted ? "lifted" : "in place"),
    season: p.site === "dholavira" && s.season,
    building_phase: p.site === "sanchi" && s.phase,
    inspected: inspectedTitle(p.spots),
    next_to_see: next,
  });
}

// ------------------------------------------------------------------------------------------ ancient Egypt
export type EgyptPlace = "giza" | "interior" | "nile" | "evidence";
export interface EgyptPort extends InspectPort {
  store: StoreApi<EgyptState>;
  /** The place on screen, read after the page has rendered. */
  place: () => EgyptPlace;
  /** Change place as the page's own doors do, and render it at once. */
  go: (place: "giza" | "interior") => void;
  viewNote: Record<GizaView, string>;
  seasons: { id: Season; label: string; text: string }[];
}
const WORLD_OF: Record<EgyptPlace, string | null> = { giza: "giza", interior: "pyramid-interior", nile: "egypt-nile", evidence: null };

export function egyptHandlers(p: EgyptPort): Handlers {
  const get = p.store.getState;
  const travel = (to: "giza" | "interior", say: string, next?: string): ActionResult => {
    lockControl.release();
    p.go(to);
    return p.place() === to ? done(say, undefined, next) : failed("That place is still loading. Please ask me again in a moment.");
  };
  return {
    "giza.view": (v) => {
      const want = v as GizaView;
      const already = get().gizaView === want;
      p.store.setState({ gizaView: want });
      p.visit(`view:${want}`);
      if (get().gizaView !== want) return failed("The view did not change. Please try again.");
      return done(already ? `The plateau already shows ${want === "today" ? "today" : "the Old Kingdom reconstruction"}.` : p.viewNote[want]);
    },
    "giza.inspect": (v) => inspectObject(p, v),
    "giza.enter": () => travel("interior", "You are now inside the Great Pyramid, by the original entrance.", "Say: take me to the Grand Gallery, or leave the pyramid."),
    "pyramid.inspect": (v) => inspectObject(p, v),
    "pyramid.section": (v) => {
      const st = useExploration.getState();
      const open = () => useExploration.getState().panel === "mission";
      const already = open() === (v === "show");
      if (!already) st.openPanel(v === "show" ? "mission" : "none");
      if (open() !== (v === "show")) return failed("The section map did not change. Please try again.");
      return v === "show" ? done(`The section map is ${already ? "already" : "now"} open in the mission panel.`, `North is on the left. Detected voids are ${get().showVoids ? "shown as dashed purple lines" : "hidden"}.`) : done(`The section map is ${already ? "already" : "now"} closed.`);
    },
    "pyramid.voids": (v) => {
      const want = v === "show";
      const already = get().showVoids === want;
      p.store.setState({ showVoids: want });
      if (want) p.visit("overlay:voids");
      if (get().showVoids !== want) return failed("The map did not change. Please try again.");
      const open = useExploration.getState().panel === "mission" || get().view === "model";
      return want
        ? done(`Detected voids are ${already ? "already" : "now"} on the section map, as dashed purple lines.`, "They were detected by muon imaging. They appear only on the map, and nobody can walk into them.", open ? undefined : "Say: show the section map, to see them.")
        : done(`Detected voids are ${already ? "already" : "now"} hidden on the section map.`);
    },
    "pyramid.exit": () => travel("giza", "You have left the pyramid. You are back on the Giza Plateau."),
    "nile.season": (v) => {
      const s = p.seasons.find((x) => x.id === v);
      if (!s) return unsupported("That season is not in this model.");
      const already = get().season === s.id;
      p.store.setState({ season: s.id });
      p.visit(s.id);
      if (get().season !== s.id) return failed("The season did not change. Please try again.");
      return done(`${already ? "The valley already shows" : "The valley now shows"} ${s.label}.`, s.text);
    },
  };
}

/** Only the controls of the place on screen. The evidence room has none. */
export function egyptControls(p: EgyptPort): Controls {
  const world = WORLD_OF[p.place()];
  return world ? guard(world, egyptHandlers(p)) : {};
}

export function describeEgypt(p: EgyptPort, next: string | null): Record<string, string> {
  const s = p.store.getState();
  const place = p.place();
  return compact({
    place: place === "interior" ? "inside the Great Pyramid" : place === "nile" ? "the Nile valley" : place === "evidence" ? "evidence sorting" : "the Giza Plateau",
    view: (place === "giza" || place === "interior") && (s.view === "walk" ? "walking" : "overview or cutaway model"),
    time_view: place === "giza" && s.gizaView,
    season: place === "nile" && s.season,
    section_map: place === "interior" && (useExploration.getState().panel === "mission" ? "open" : "closed"),
    detected_voids: place === "interior" && (s.showVoids ? "shown on the map only" : "hidden"),
    inspected: inspectedTitle(p.spots),
    next_to_see: next,
  });
}
