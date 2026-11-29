import { Globe2, Layers as LayersIcon, Map as MapIcon, Mountain, Target } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FlatMap, Globe, type Layers, type Selection } from "../components/geography/Globe";
import { ProfileChart, TerrainScene, type ColourMode } from "../components/geography/TerrainScene";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { FactCards, SceneFailed, SourcesPanel, useGuideMission, useLesson, VisitChecklist } from "../components/learning/LessonKit";
import { ChiragDrawerContent, useCompanionLoop, VoiceDock } from "../components/world/CompanionKit";
import { MissionOutcome } from "../components/world/MissionOutcome";
import { WorldShell } from "../components/world/WorldShell";
import { DATA_SOURCE, findCountry, findRegion, GANGA_POINTS, INDIA_REGIONS, nearestRiver, QUIZ_CONTINENTS, RIVER_FACTS, RIVERS, type LonLat } from "../features/geography/geoData";
import { elevationProfile, loadTerrain, TERRAIN_REGIONS, TRANSECTS, type Terrain, type TerrainRegionId } from "../features/geography/terrain";
import { speak } from "../features/voice/speech";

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
  if (id === "ganga-source") return "Visit the Ganga's source";
  if (id === "ganga-mouth") return "Visit the Ganga's mouth";
  if (id === "quiz:continents") return "Find all seven continents";
  return id;
};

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
  const { lesson, error, retry } = useLesson("geography-explorer");
  const [missionIdx, setMissionIdx] = useState(params.get("set") === "world" ? 3 : 0);
  const [view, setView] = useState<"globe" | "terrain">(() => (new URLSearchParams(window.location.search).get("view") === "terrain" ? "terrain" : "globe"));
  const [layers, setLayers] = useState<Layers>({ borders: true, continents: false, rivers: true, regions: true, monsoon: false, graticule: false });
  const [selection, setSelectionRaw] = useState<Selection>(null);
  const [activeRiver, setActiveRiver] = useState<string | null>(null);
  const setSelection = (s: Selection) => {
    setSelectionRaw(s);
    if (s?.type === "river") setActiveRiver(s.name);
    else if (s?.type !== "point") setActiveRiver(null);
  };
  const [focus, setFocus] = useState<LonLat | null>(null);
  const [visited, setVisited] = useState<Set<string>>(new Set());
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

  const lm = lesson?.missions[missionIdx];
  const guide = useGuideMission(lm?.id ?? "geo_ganga", lm?.required_visits ?? [], visited, {}, lm?.allowed_visits ?? []);
  const loop = useCompanionLoop(lm?.id ?? "", guide.feedback);
  const visit = (id: string) => setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
  const quizOn = lm?.id === "geo_world" && quizIdx < QUIZ_CONTINENTS.length && view === "globe";

  useEffect(() => {
    if (lm) speak(`${lm.title}. ${lm.objective} ${lm.prompt}`);
    if (lm?.id === "geo_monsoon" || lm?.id === "geo_compare" || lm?.id === "geo_ganga") setFocus([80, 22]);
    if (lm?.id === "geo_profile") openTerrain("himalaya");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lm]);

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
    if (m !== null) speak(`About ${Math.round(m)} metres here.`, {});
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

  const items = (lm?.required_visits ?? []).map((id) => ({ id, label: VISIT_LABEL(id) }));

  const scene =
    view === "terrain" ? (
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
    <>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error} <button className="underline" onClick={retry}>Retry</button>
        </p>
      )}
      {lm && (
        <div>
          <h2 className="font-display text-lg text-warm">{lm.title}</h2>
          <p className="text-sm text-ink-400">{lm.objective}</p>
        </div>
      )}
      {lm && (
        <div className="card-paper">
          <VisitChecklist items={items} visited={visited} />
        </div>
      )}
      {quizOn && (
        <p className="rounded-lg bg-world/20 p-2 text-sm font-semibold text-warm" aria-live="polite">
          Find: {QUIZ_CONTINENTS[quizIdx] === "Oceania" ? "Oceania (Australia)" : QUIZ_CONTINENTS[quizIdx]} ({quizIdx + 1}/7). Click it on the globe or 2D map.
          {quizMsg && <span className="block font-normal text-ink-400">{quizMsg}</span>}
        </p>
      )}

      {view === "terrain" ? (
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
          {activeRiver === "Ganga (Ganges)" && (
            <div className="flex flex-wrap gap-1">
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
            {view === "terrain" ? "About this terrain" : selection ? (selection.type === "country" ? `${selection.name} (${selection.continent})` : selection.name) : "Click the globe to explore"}
          </h3>
          <FactCards lesson={lesson} ids={factIds} />
          <SourcesPanel lesson={lesson} />
        </>
      )}
    </>
  );

  return (
    <WorldShell
      world="geography"
      kicker={`Earth Explorer · ${lesson?.grades ?? "Classes 6-9"}`}
      title={view === "terrain" ? `Terrain: ${TERRAIN_REGIONS.find((r) => r.id === regionId)?.label ?? ""}` : "Earth Explorer"}
      backTo={{ to: "/geography", label: "Geography" }}
      missions={(lesson?.missions ?? []).map((m) => ({ id: m.id, label: m.title }))}
      activeMission={lm?.id}
      onMission={(id) => setMissionIdx(lesson!.missions.findIndex((m) => m.id === id))}
      progress={lm ? { done: lm.required_visits.filter((v) => visited.has(v)).length, total: lm.required_visits.length } : undefined}
      toolbar={toolbar}
      scene={scene}
      rail={rail}
      companion={
        <ChiragDrawerContent
          intro={guide.explored ? "Great exploring. Now explain the relationship you found in the voice dock." : "Use the globe or terrain to complete the checklist, then explain what you found."}
          feedback={guide.feedback}
          error={guide.error}
          onAnswer={(q) => loop.answer(q, () => guide.setExplanation(""))}
          extra={
            <MissionOutcome
              explored={guide.explored}
              feedback={guide.feedback}
              completed={guide.completed}
              onFinishAnyway={() => void guide.finishAnyway()}
              onNext={lesson && missionIdx < lesson.missions.length - 1 ? () => setMissionIdx(missionIdx + 1) : undefined}
              onKeepExploring={guide.reset}
            />
          }
        />
      }
      dock={
        <VoiceDock question={loop.followUp ?? lm?.prompt} value={guide.explanation} onChange={guide.setExplanation} onSubmit={(t) => void guide.submit(t)} busy={guide.status === "loading"} focusToken={loop.focusToken} />
      }
    />
  );
}
