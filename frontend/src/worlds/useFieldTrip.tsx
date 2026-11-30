/** Field-trip state and panels for the Geography page: stops, measuring posts, rain gauges, travel between places. */
import { useCallback, useMemo, useState } from "react";
import { useStore } from "zustand";
import { InspectContent } from "../components/exploration/panels";
import { ProfileChart } from "../components/geography/TerrainScene";
import { lockControl, useExploration } from "../features/exploration/explorationStore";
import type { WorldInteractable } from "../features/exploration/types";
import type { ExplorerMission } from "../features/exploration/useExplorerMission";
import { crossSection, FIELD_STOPS, FIELD_TRIPS } from "../features/geography/field";
import { chiragSays } from "../features/voice/voiceSession";
import { compact } from "../features/worldActions/common";
import { MONSOON_LINE, setMonsoon } from "../features/worldActions/geoActions";
import { createFieldStore } from "../features/worldActions/stores";
import { useFieldSite } from "./FieldWorld";

export const gaugeName = (k: string) => (k === "lee" ? "behind the crest" : k);

export function useFieldTrip(initialStop: string, m: ExplorerMission, leave: () => void) {
  const [stopId, setStopId] = useState(initialStop);
  const [sim] = useState(createFieldStore);
  const { monsoon } = useStore(sim);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const stop = FIELD_STOPS.find((f) => f.id === stopId)!;
  const site = useFieldSite(stop);
  const ready = site !== null && site !== "error" ? site : null;
  const trip = FIELD_TRIPS.find((t) => t.mission === m.lm?.id && t.stops.includes(stopId)) ?? FIELD_TRIPS.find((t) => t.stops.includes(stopId))!;
  const nextStop = FIELD_STOPS.find((f) => f.id === trip.stops[trip.stops.indexOf(stopId) + 1]);
  const { visit, inspect } = m;

  const open = useCallback((id: string) => {
    lockControl.release();
    useExploration.getState().inspect(null);
    sim.setState({ monsoon: false });
    setStopId(id);
  }, [sim]);
  const toggleMonsoon = () => {
    const on = !monsoon;
    setMonsoon({ store: sim, visit }, on);
    chiragSays(on ? MONSOON_LINE.on : MONSOON_LINE.off);
  };

  const interactables = useMemo<WorldInteractable[]>(() => {
    if (!ready) return [];
    const list: WorldInteractable[] = [
      { id: stop.id, title: stop.title, type: "inspect", prompt: `Look around: ${stop.title}`, pos: ready.view, range: 11, through: true, onInteract: () => inspect(stop.id, stop.title, stop.facts[0]) },
      ...ready.line.posts.map((p, i) => ({
        id: `post-${i}`,
        title: `Measuring post ${i + 1}`,
        type: "measure" as const,
        prompt: `Measure the height at post ${i + 1}`,
        pos: p,
        range: 5,
        through: true,
        onInteract: () => {
          const h = Math.round(ready.metres(p[0], p[2]));
          setHeights((x) => ({ ...x, [`${stop.id}-${i}`]: h }));
          visit("measure");
          inspect("profile", "Elevation profile", "terrain_data");
          useExploration.getState().say(`${h} metres above sea level`);
        },
      })),
      // reached from the posts; listed so that the panel (and keyboard users) can open it directly
      { id: "profile", title: "Elevation profile", type: "measure", prompt: "Read the elevation profile", pos: [0, -9999, 0], range: 0.01, onInteract: () => inspect("profile", "Elevation profile", "terrain_data") },
    ];
    if (ready.gauges)
      for (const [k, g] of Object.entries(ready.gauges))
        list.push({
          id: `gauge:${k}`,
          title: `Rain gauge: ${gaugeName(k)}`,
          type: "measure",
          prompt: monsoon ? "Read the rain gauge" : "Read the rain gauge (start the monsoon first)",
          pos: g.pos,
          range: 6,
          through: true,
          onInteract: () => {
            if (!monsoon) return useExploration.getState().say("The gauge is nearly empty. Start the monsoon first (button at the top right).");
            visit(`gauge:${k}`);
            inspect(`gauge:${k}`, `Rain gauge: ${gaugeName(k)}`, "orographic");
          },
        });
    list.push({
      id: "sign",
      title: "Signpost",
      type: "enter",
      prompt: nextStop ? `Travel to: ${nextStop.title}` : "Return to the globe",
      pos: ready.sign,
      range: 5,
      through: true,
      onInteract: () => {
        if (nextStop) open(nextStop.id);
        else {
          lockControl.release();
          leave();
        }
      },
    });
    return list;
  }, [ready, stop, monsoon, nextStop, inspect, visit, open, leave]);

  const missing = m.missing[0];
  const target = useMemo(() => {
    if (!ready) return null;
    if (missing?.startsWith("gauge:") && ready.gauges) return { pos: ready.gauges[missing.slice(6) as "coast"].pos, label: `Rain gauge: ${gaugeName(missing.slice(6))}` };
    if (missing === stop.id) return { pos: ready.view, label: stop.title };
    if (missing?.startsWith("field:")) return { pos: ready.sign, label: "Signpost to the next place" };
    return null;
  }, [ready, missing, stop]);
  const section = useMemo(() => (ready ? crossSection(ready.terrain, ready.line.a, ready.line.b) : []), [ready]);

  const panel = (id: string) => (
    <InspectContent m={m} facts={id === "profile" ? ["terrain_data"] : id.startsWith("gauge:") ? ["orographic", "sw_monsoon"] : stop.facts}>
      {id.startsWith("gauge:") && ready?.gauges ? (
        <div className="card-paper text-sm">
          <p className="font-semibold">Rain collected (relative index, largest = 100)</p>
          {(Object.entries(ready.gauges) as [string, { index: number }][]).map(([k, g]) => (
            <div key={k} className="mt-1 text-xs">
              {k === "lee" ? "Behind the crest (leeward)" : k === "crest" ? "Crest (windward)" : "Coastal lowland"}: {m.visited.has(`gauge:${k}`) ? g.index : "not read yet"}
              {m.visited.has(`gauge:${k}`) && (
                <div className="h-2 rounded bg-slate-200">
                  <div className="h-2 rounded bg-blue-600" style={{ width: `${g.index}%` }} />
                </div>
              )}
            </div>
          ))}
          <p className="mt-2 text-[11px] text-slate-600">Simplified educational model on this real terrain profile. Not a measurement and not a forecast.</p>
        </div>
      ) : (
        <>
          {section.length > 1 && <ProfileChart points={section} title="Cross-section through your position" />}
          <p className="text-xs text-ink-400">
            Measured here: {[0, 1, 2].filter((i) => heights[`${stop.id}-${i}`] !== undefined).map((i) => `post ${i + 1}: ${heights[`${stop.id}-${i}`]} m`).join(", ") || "use the red and white posts"}. {ready?.terrain.meta.elevation_limitations}
          </p>
        </>
      )}
    </InspectContent>
  );
  const fallback = (
    <div className="absolute inset-0 overflow-y-auto p-6 pb-40 pt-28">
      <div className="mx-auto flex max-w-xl flex-col gap-2">
        <p className="text-sm">The 3D landscape cannot start here. The same places and measurements are listed below.</p>
        {section.length > 1 && <ProfileChart points={section} title={stop.title} />}
        {interactables.map((i) => (
          <button key={i.id} className="btn-shell" onClick={i.onInteract}>
            {i.prompt}
          </button>
        ))}
        {ready?.gauges && (
          <button className="btn-shell" onClick={toggleMonsoon}>
            {monsoon ? "Stop" : "Start"} the monsoon
          </button>
        )}
      </div>
    </div>
  );
  /** Deterministic state for Chirag's context. */
  const describe = () =>
    compact({
      place: stop.title,
      trip: trip.label,
      landscape: ready ? "loaded" : site === "error" ? "could not be loaded" : "loading",
      monsoon: Boolean(ready?.gauges) && (sim.getState().monsoon ? "running" : "stopped"),
      gauges_read: Boolean(ready?.gauges) && (["coast", "crest", "lee"].filter((k) => m.visited.has(`gauge:${k}`)).map(gaugeName).join(", ") || "none"),
      measured: [0, 1, 2].filter((i) => heights[`${stop.id}-${i}`] !== undefined).map((i) => `post ${i + 1}: ${heights[`${stop.id}-${i}`]} m`).join(", "),
      inspected: interactables.find((i) => i.id === useExploration.getState().inspectingId)?.title,
      next_stop: nextStop?.title,
    });
  return { stopId, stop, site, ready, trip, open, sim, describe, monsoon, toggleMonsoon, interactables, target, panel, fallback };
}
