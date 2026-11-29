import { CloudRain, Footprints, Globe2, Layers as LayersIcon, Map as MapIcon, Mountain, Target } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FlatMap, Globe, type Layers, type Selection } from "../components/geography/Globe";
import { ProfileChart, TerrainScene, type ColourMode } from "../components/geography/TerrainScene";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { ExplorationCanvas } from "../components/exploration/ExplorationCanvas";
import { ExplorationHUD } from "../components/exploration/ExplorationHUD";
import { Companion, MissionRail } from "../components/exploration/panels";
import { FactCards, SceneFailed } from "../components/learning/LessonKit";
import { WorldShell } from "../components/world/WorldShell";
import { DATA_SOURCE, findCountry, findRegion, GANGA_POINTS, INDIA_REGIONS, nearestRiver, QUIZ_CONTINENTS, RIVER_FACTS, RIVERS, type LonLat } from "../features/geography/geoData";
import { elevationProfile, loadTerrain, TERRAIN_REGIONS, TRANSECTS, type Terrain, type TerrainRegionId } from "../features/geography/terrain";
import { useExplorerMission } from "../features/exploration/useExplorerMission";
import { FIELD_STOPS, FIELD_TRIPS } from "../features/geography/field";
import { chiragSays as speak } from "../features/voice/voiceSession";
import { useWorldActions } from "../features/conversation/worldActions";
import { fieldFog, FieldScene } from "../worlds/FieldWorld";
import { gaugeName, useFieldTrip } from "../worlds/useFieldTrip";

const LAYER_LABELS: Record<keyof Layers, string> = {
  borders: "Country borders (overlay)",
  continents: "Continent tint (overlay)",
  rivers: "Major rivers (Natural Earth 1:50m)",
  regions: "India's physical regions (approximate)",
  monsoon: "SW monsoon winds (Jun-Sep, schematic)",
  graticule: "Latitude grid, Equator and Tropics",
};

const VISIT_LABEL = (id: string) => {
  if (id.startsWith("river:")) return `Select the ${id.slice(6)} river`;
  if (id.startsWith("region:")) return `Select the ${INDIA_REGIONS.find((r) => `region:${r.id}` === id)?.name ?? id}`;
  if (id.startsWith("terrain:")) return `Open the ${TERRAIN_REGIONS.find((r) => `terrain:${r.id}` === id)?.label ?? id} terrain`;
  if (id.startsWith("profile:")) return `Draw the profile: ${TRANSECTS[id.slice(8)]?.label ?? id}`;
  if (id === "layer:monsoon") return "Turn on the monsoon layer";
  if (id.startsWith("field:")) return FIELD_STOPS.find((f) => f.id === id)?.title ?? id;
  if (id === "sim:monsoon") return "Start the monsoon";
  if (id.startsWith("gauge:")) return `Read the rain gauge: ${gaugeName(id.slice(6))}`;
  if (id === "ganga-source") return "Visit the Ganga's source";
  if (id === "ganga-mouth") return "Visit the Ganga's mouth";
  if (id === "quiz:continents") return "Find all seven continents";
  return id;
};

const TRIP_FOR_REGION: Record<string, string> = { himalayas: "ganga", plains: "ganga", thar: "landforms", deccan: "landforms", "western-ghats": "monsoon" };

const TERRAIN_LABELS: Record<string, { lonlat: LonLat; text: string }[]> = {
  india: [
    { lonlat: [80, 31], text: "Himalaya" },
    { lonlat: [80, 26.5], text: "Ganga plain" },
    { lonlat: [71, 27], text: "Thar Desert" },
    { lonlat: [77.5, 17], text: "Deccan Plateau" },
    { lonlat: [74.3, 14], text: "Western Ghats" },
  ],
  himalaya: [
    { lonlat: [86.92, 27.99], text: "Mt Everest area" },
    { lonlat: [83, 26.5], text: "Ganga plain" },
    { lonlat: [88, 30.5], text: "Tibetan Plateau" },
  ],
  "western-ghats": [
    { lonlat: [74.9, 13], text: "Western Ghats" },
    { lonlat: [78, 15.5], text: "Deccan Plateau" },
    { lonlat: [73.2, 15], text: "Arabian Sea" },
  ],
};

export default function GeographyPage() {
  const [params] = useSearchParams();
  const [view, setView] = useState<"globe" | "terrain" | "field">(() => {
    const v = new URLSearchParams(window.location.search).get("view");
    return v === "terrain" ? "terrain" : v === "field" ? "field" : "globe";
  });
  const trip0 = FIELD_TRIPS.find((t) => t.id === params.get("trip")) ?? FIELD_TRIPS[0];
  const [layers, setLayers] = useState<Layers>({ borders: true, continents: false, rivers: true, regions: true, monsoon: false, graticule: false });
  const [selection, setSelectionRaw] = useState<Selection>(null);
  const [activeRiver, setActiveRiver] = useState<string | null>(null);
  const setSelection = (s: Selection) => {
    setSelectionRaw(s);
    if (s?.type === "river") setActiveRiver(s.name);
    else if (s?.type !== "point") setActiveRiver(null);
  };
  const [focus, setFocus] = useState<LonLat | null>(null);
  const [flat, setFlat] = useState(() => !hasWebGL());
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizMsg, setQuizMsg] = useState<string | null>(null);
  // terrain state
  const [regionId, setRegionId] = useState<TerrainRegionId>("india");
  const [terrain, setTerrain] = useState<Terrain | null>(null);
  const [terrainError, setTerrainError] = useState<string | null>(null);
  const [mode, setMode] = useState<ColourMode>("imagery");
  const [exaggeration, setExaggeration] = useState(25);
  const [showRivers, setShowRivers] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [transectId, setTransectId] = useState<string | null>(null);
  const [picks, setPicks] = useState<LonLat[]>([]);

  const observed = useMemo(() => ({ view }), [view]);
  const m = useExplorerMission({
    lessonId: "geography-explorer",
    subjectId: "geography",
    topicId: "explorer",
    worldId: `geography-${view}`,
    initialMission: view === "field" ? trip0.mission : params.get("set") === "world" ? "geo_world" : undefined,
    label: VISIT_LABEL,
    observed,
    muteIntro: view !== "field",
  });
  const { lesson, lm, visit } = m;
  const leave = useCallback(() => setView("globe"), []);
  const field = useFieldTrip(trip0.stops[0], m, leave);
  const startTrip = (id: string) => {
    const t = FIELD_TRIPS.find((x) => x.id === id)!;
    m.setMission(t.mission);
    field.open(t.stops[0]);
    setView("field");
  };
  // The conversation can open a trip or a view while this page is already open (same route, new query).
  const viewParam = params.get("view");
  const tripParam = params.get("trip");
  useEffect(() => {
    if (viewParam === "field" && tripParam && FIELD_TRIPS.some((t) => t.id === tripParam)) startTrip(tripParam);
    else if (viewParam === "terrain") setView("terrain");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewParam, tripParam]);
  useWorldActions({
    conversationWorld: view === "field" ? `field-${field.trip.id}` : null,
    openStop: view === "field" ? field.open : undefined,
    controls:
      view === "field" && field.stop.biome === "ghats"
        ? {
            "geo.monsoon": () => {
              if (field.monsoon) return "The monsoon is already running.";
              field.toggleMonsoon();
              return "";
            },
          }
        : {},
    explainFocus: m.explainFocus,
    showHint: m.showHint,
  });
  const quizOn = lm?.id === "geo_world" && quizIdx < QUIZ_CONTINENTS.length && view === "globe";

  const lmId = lm?.id;
  useEffect(() => {
    const trip = FIELD_TRIPS.find((t) => t.mission === lmId);
    if (trip) {
      if (!trip.stops.includes(field.stopId)) field.open(trip.stops[0]);
      setView("field");
      return;
    }
    if (lm && view === "field") setView("globe");
    if (lm) speak(`${lm.title}. ${lm.objective}`);
    if (lm?.id === "geo_monsoon" || lm?.id === "geo_compare" || lm?.id === "geo_ganga") setFocus([80, 22]);
    if (lm?.id === "geo_profile") openTerrain("himalaya");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lmId]);

  useEffect(() => {
    if (view !== "terrain") return;
    let live = true;
    setTerrain(null);
    setTerrainError(null);
    loadTerrain(regionId)
      .then((t) => live && setTerrain(t))
      .catch(() => live && setTerrainError("The terrain data could not be loaded."));
    return () => {
      live = false;
    };
  }, [view, regionId]);

  const openTerrain = (id: TerrainRegionId) => {
    setView("terrain");
    setRegionId(id);
    setExaggeration(TERRAIN_REGIONS.find((r) => r.id === id)?.defaultExaggeration ?? 10);
    setTransectId(null);
    setPicks([]);
    visit(`terrain:${id}`);
  };

  const toggle = (k: keyof Layers) =>
    setLayers((l) => {
      const next = { ...l, [k]: !l[k] };
      if (k === "monsoon" && next.monsoon) visit("layer:monsoon");
      return next;
    });

  const pick = (ll: LonLat) => {
    if (quizOn) {
      const c = findCountry(ll);
      const want = QUIZ_CONTINENTS[quizIdx];
      if (c?.continent === want) {
        setQuizMsg(`Correct: ${c.name} is in ${want}.`);
        if (quizIdx + 1 >= QUIZ_CONTINENTS.length) visit("quiz:continents");
        setQuizIdx((i) => i + 1);
      } else setQuizMsg(c ? `${c.name} is in ${c.continent}. Try again: find ${want}.` : `That is ocean. Find ${want}.`);
      if (c) setSelection({ type: "country", id: c.id, name: c.name, continent: c.continent });
      return;
    }
    const region = layers.regions ? findRegion(ll) : null;
    const river = layers.rivers ? nearestRiver(ll, 0.8) : null;
    if (river) {
      setSelection({ type: "river", name: river.name });
      visit(`river:${river.name}`);
      speak(`${river.name}.`);
      return;
    }
    if (region) {
      setSelection({ type: "region", id: region.id, name: region.name });
      visit(`region:${region.id}`);
      const f = lesson?.facts.find((x) => x.id === region.facts[0]);
      if (f) speak(`${region.name}. ${f.text}`);
      return;
    }
    const c = findCountry(ll);
    setSelection(c ? { type: "country", id: c.id, name: c.name, continent: c.continent } : null);
  };

  const pointVisit = (id: string) => {
    visit(id);
    const p = id === GANGA_POINTS.source.id ? GANGA_POINTS.source : GANGA_POINTS.mouth;
    setSelection({ type: "point", id, name: p.name });
    setFocus(p.lonlat);
    speak(p.name);
  };

  const terrainPick = (ll: LonLat, m: number | null) => {
    setPicks((p) => (p.length >= 2 ? [ll] : [...p, ll]));
    setTransectId(null);
    if (m !== null) speak(`About ${Math.round(m)} metres here.`);
  };

  const transect = transectId ? TRANSECTS[transectId] : null;
  const profile = useMemo(() => {
    if (!terrain) return [];
    if (transect && transect.region === terrain.meta.id) return elevationProfile(terrain, transect.a, transect.b);
    if (picks.length === 2) return elevationProfile(terrain, picks[0], picks[1]);
    return [];
  }, [terrain, transect, picks]);

  const factIds = useMemo(() => {
    if (view === "terrain") return ["terrain_data", "himalayas", "collision"];
    if (!selection) return ["map_note"];
    if (selection.type === "region") return INDIA_REGIONS.find((r) => r.id === selection.id)!.facts;
    if (selection.type === "river") return RIVER_FACTS[selection.name] ?? ["map_note"];
    if (selection.type === "point") return ["ganga", "ganga_mouth"];
    return selection.continent ? ["continents", "oceans"] : ["map_note"];
  }, [selection, view]);


  const { ready, stop } = field;
  const scene =
    view === "field" ? (
      field.site === "error" ? (
        <div className="grid h-full place-items-center p-6 text-center text-sm" role="alert">
          <button className="btn-shell" onClick={leave}>This landscape could not be loaded. Return to the globe</button>
        </div>
      ) : !ready ? (
        <div className="grid h-full place-items-center text-sm text-ink-400" role="status">Loading elevation data...</div>
      ) : hasWebGL() ? (
        <ExplorationCanvas key={stop.id} def={ready.def} interactables={field.interactables} fallback={field.fallback} background={fieldFog(stop)[0]} fog={fieldFog(stop)} far={2600} near={0.1} objective={field.target?.pos ?? null} beaconHeight={24} exposure={1.05}>
          <FieldScene site={ready} monsoon={field.monsoon} />
        </ExplorationCanvas>
      ) : (
        field.fallback
      )
    ) : view === "terrain" ? (
      terrain ? (
        <SceneErrorBoundary key={regionId} fallback={<SceneFailed />}>
          <TerrainScene
            terrain={terrain}
            mode={mode}
            exaggeration={exaggeration}
            showRivers={showRivers}
            showLabels={showLabels}
            transect={transect && transect.region === terrain.meta.id ? transect : picks.length === 2 ? { a: picks[0], b: picks[1] } : null}
            picks={picks}
            onPick={terrainPick}
            labels={TERRAIN_LABELS[terrain.meta.id] ?? []}
          />
        </SceneErrorBoundary>
      ) : (
        <div className="grid h-full place-items-center text-sm text-ink-400" role="status">
          {terrainError ?? "Loading terrain data..."}
        </div>
      )
    ) : flat ? (
      <FlatMap layers={layers} selection={selection} onPick={pick} />
    ) : (
      <SceneErrorBoundary fallback={<FlatMap layers={layers} selection={selection} onPick={pick} />}>
        <Globe layers={layers} selection={selection} activeRiver={activeRiver} focus={focus} onPick={pick} onPoint={pointVisit} />
      </SceneErrorBoundary>
    );

  const toolbar = (
    <>
      {view === "field" && ready?.gauges && (
        <button className={`chip ${field.monsoon ? "chip-on" : "chip-off"}`} aria-pressed={field.monsoon} onClick={field.toggleMonsoon}>
          <CloudRain size={14} aria-hidden /> {field.monsoon ? "Stop the monsoon" : "Start the monsoon"}
        </button>
      )}
      <button className={`chip ${view === "field" ? "chip-on" : "chip-off"}`} aria-pressed={view === "field"} onClick={() => startTrip(field.trip.id)}>
        <Footprints size={14} aria-hidden /> Field trip
      </button>
      <button className={`chip ${view === "globe" && !flat ? "chip-on" : "chip-off"}`} onClick={() => (setView("globe"), setFlat(false))} aria-pressed={view === "globe" && !flat}>
        <Globe2 size={14} aria-hidden /> Globe
      </button>
      <button className={`chip ${view === "terrain" ? "chip-on" : "chip-off"}`} onClick={() => openTerrain(regionId)} aria-pressed={view === "terrain"}>
        <Mountain size={14} aria-hidden /> Terrain
      </button>
      <button className={`chip ${flat && view === "globe" ? "chip-on" : "chip-off"}`} onClick={() => (setView("globe"), setFlat(true))} aria-pressed={flat && view === "globe"}>
        <MapIcon size={14} aria-hidden /> 2D map
      </button>
      {view === "globe" && (
        <button className="chip chip-off" onClick={() => setFocus([80, 22])} title="Focus India">
          <Target size={14} aria-hidden /> India
        </button>
      )}
    </>
  );

  const rail = (
    <MissionRail m={m}>
      <div className="flex flex-col gap-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">Field trips</p>
        {FIELD_TRIPS.map((t) => (
          <button key={t.id} className={`chip justify-start ${lm?.id === t.mission ? "chip-on" : "chip-off"}`} onClick={() => startTrip(t.id)}>
            <Footprints size={13} aria-hidden /> {t.label}
          </button>
        ))}
        {view === "field" && (
          <div className="flex flex-wrap gap-1" aria-label="Places on this trip">
            {field.trip.stops.map((id) => (
              <button key={id} className={`chip ${id === field.stopId ? "chip-on" : "chip-off"}`} onClick={() => field.open(id)}>
                {m.visited.has(id) ? "✓ " : ""}
                {FIELD_STOPS.find((f) => f.id === id)!.title.split(":")[0]}
              </button>
            ))}
          </div>
        )}
      </div>
      {quizOn && (
        <p className="rounded-lg bg-world/20 p-2 text-sm font-semibold text-warm" aria-live="polite">
          Find: {QUIZ_CONTINENTS[quizIdx] === "Oceania" ? "Oceania (Australia)" : QUIZ_CONTINENTS[quizIdx]} ({quizIdx + 1}/7). Click it on the globe or 2D map.
          {quizMsg && <span className="block font-normal text-ink-400">{quizMsg}</span>}
        </p>
      )}

      {view === "field" ? (
        ready && <p className="text-xs text-ink-400">{ready.def.scaleNote} {ready.terrain.meta.attribution}</p>
      ) : view === "terrain" ? (
        <div className="flex flex-col gap-2 text-sm">
          <label className="flex flex-col gap-1 text-xs text-ink-400">
            Region
            <select className="rounded border border-white/15 bg-ink-800 px-2 py-1 text-sm text-warm" value={regionId} onChange={(e) => openTerrain(e.target.value as TerrainRegionId)}>
              {TERRAIN_REGIONS.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
          </label>
          <div role="radiogroup" aria-label="Terrain colouring" className="flex flex-wrap gap-1">
            {(["imagery", "elevation", "hillshade"] as ColourMode[]).map((m) => (
              <button key={m} role="radio" aria-checked={mode === m} className={`chip ${mode === m ? "chip-on" : "chip-off"}`} onClick={() => setMode(m)}>
                {m === "imagery" ? "Imagery + relief" : m === "elevation" ? "Colour by elevation" : "Hillshade"}
              </button>
            ))}
          </div>
          <label className="text-xs text-ink-400">
            Vertical exaggeration: <strong className="text-warm">{exaggeration}x</strong> (heights are stretched to make relief readable)
            <input type="range" min={1} max={40} value={exaggeration} onChange={(e) => setExaggeration(Number(e.target.value))} className="w-full" />
          </label>
          <div className="flex flex-wrap gap-3 text-xs">
            <label className="flex items-center gap-1"><input type="checkbox" checked={showRivers} onChange={() => setShowRivers(!showRivers)} /> Rivers</label>
            <label className="flex items-center gap-1"><input type="checkbox" checked={showLabels} onChange={() => setShowLabels(!showLabels)} /> Labels</label>
          </div>
          <p className="text-xs font-semibold text-ink-400">Elevation profiles</p>
          {Object.values(TRANSECTS)
            .filter((t) => t.region === regionId)
            .map((t) => (
              <button
                key={t.id}
                className={`chip justify-start text-left ${transectId === t.id ? "chip-on" : "chip-off"}`}
                onClick={() => {
                  setTransectId(t.id);
                  setPicks([]);
                  visit(`profile:${t.id}`);
                }}
              >
                {t.label}
              </button>
            ))}
          <p className="text-[11px] text-ink-400">Or click two points on the terrain to draw your own profile.</p>
          {profile.length > 1 && <ProfileChart points={profile} title={transect?.label ?? "Your profile"} />}
          {terrain && (
            <div className="card-paper text-[11px] text-slate-700">
              <p className="font-semibold text-slate-900">{terrain.meta.title}</p>
              <p>Range in this tile set: {terrain.meta.min_m} m to {terrain.meta.max_m} m. Grid spacing about {(terrain.meta.grid_spacing_m_approx / 1000).toFixed(1)} km.</p>
              <p className="mt-1">{terrain.meta.elevation_limitations}</p>
              <p className="mt-1">{terrain.meta.attribution}</p>
            </div>
          )}
        </div>
      ) : (
        <>
          <fieldset className="text-sm">
            <legend className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-400"><LayersIcon size={12} aria-hidden /> Layers</legend>
            {(Object.keys(LAYER_LABELS) as (keyof Layers)[]).map((k) => (
              <label key={k} className="flex items-center gap-2 text-warm">
                <input type="checkbox" checked={layers[k]} onChange={() => toggle(k)} /> {LAYER_LABELS[k]}
              </label>
            ))}
          </fieldset>
          <label className="flex flex-col text-xs text-ink-400">
            Select a river
            <select
              className="rounded border border-white/15 bg-ink-800 px-2 py-1 text-sm text-warm"
              value={activeRiver ?? ""}
              onChange={(e) => {
                const r = RIVERS.find((x) => x.name === e.target.value);
                if (!r) return;
                setSelection({ type: "river", name: r.name });
                visit(`river:${r.name}`);
                setFocus(r.lines[0][Math.floor(r.lines[0].length / 2)]);
              }}
            >
              <option value="">Choose...</option>
              {RIVERS.map((r) => <option key={r.name} value={r.name}>{r.name}</option>)}
            </select>
          </label>
          <label className="flex flex-col text-xs text-ink-400">
            Select an Indian region
            <select
              className="rounded border border-white/15 bg-ink-800 px-2 py-1 text-sm text-warm"
              value={selection?.type === "region" ? selection.id : ""}
              onChange={(e) => {
                const r = INDIA_REGIONS.find((x) => x.id === e.target.value);
                if (!r) return;
                setSelection({ type: "region", id: r.id, name: r.name });
                visit(`region:${r.id}`);
                setFocus(r.ring[0]);
              }}
            >
              <option value="">Choose...</option>
              {INDIA_REGIONS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
          {selection?.type === "region" && TRIP_FOR_REGION[selection.id] && (
            <button className="btn-world" onClick={() => startTrip(TRIP_FOR_REGION[selection.id])}>
              <Footprints size={14} aria-hidden /> Go there on a field trip
            </button>
          )}
          {activeRiver === "Ganga (Ganges)" && (
            <div className="flex flex-wrap gap-1">
              <button className="btn-world" onClick={() => startTrip("ganga")}><Footprints size={14} aria-hidden /> Walk along the Ganga</button>
              <button className="chip chip-off" onClick={() => pointVisit(GANGA_POINTS.source.id)}>▲ Go to source</button>
              <button className="chip chip-off" onClick={() => pointVisit(GANGA_POINTS.mouth.id)}>▼ Go to mouth</button>
            </div>
          )}
          <p className="text-[11px] text-ink-400">{DATA_SOURCE} Base imagery: Natural Earth II (public domain). Educational map, not survey or navigation grade.</p>
        </>
      )}
      {lesson && (
        <>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">
            {view === "field" ? "About this place" : view === "terrain" ? "About this terrain" : selection ? (selection.type === "country" ? `${selection.name} (${selection.continent})` : selection.name) : "Click the globe to explore"}
          </h3>
          <FactCards lesson={lesson} ids={view === "field" ? stop.facts : factIds} />
        </>
      )}
    </MissionRail>
  );

  return (
    <WorldShell
      world="geography"
      kicker={`Geography · ${view === "field" ? stop.place : lesson?.grades ?? "Classes 6-9"}`}
      title={view === "field" ? stop.title : view === "terrain" ? `Terrain: ${TERRAIN_REGIONS.find((t) => t.id === regionId)?.label ?? ""}` : "Earth Explorer"}
      backTo={{ to: "/geography", label: "Geography" }}
      missions={m.missions}
      activeMission={lm?.id}
      onMission={m.setMission}
      progress={m.progress}
      objective={m.objective}
      toolbar={toolbar}
      offline={m.offline}
      openRail={view !== "field"}
      scene={scene}
      hud={view === "field" && ready && hasWebGL() ? <ExplorationHUD key={stop.id} def={ready.def} interactables={field.interactables} inspect={field.panel} objective={field.target} visited={m.visited} /> : undefined}
      companionSignal={m.guide.feedback}
      rail={rail}
      companion={<Companion m={m} intro={view === "field" ? "Look around, measure the land and follow the signposts. I will ask you about the place you are standing in." : "Use the globe to find a place, then go there on a field trip."} />}
    />
  );
}
