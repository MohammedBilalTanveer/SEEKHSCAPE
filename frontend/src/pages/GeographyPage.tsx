import { ArrowRight, CheckCircle2, Globe2, Map as MapIcon, RefreshCw, Target } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { GuideCompanion } from "../components/companion/GuideCompanion";
import { FlatMap, Globe, type Layers, type Selection } from "../components/geography/Globe";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { FactCards, SourcesPanel, useGuideMission, useLesson, VisitChecklist } from "../components/learning/LessonKit";
import { UNDERSTANDING_TEXT } from "../components/mission/Screens";
import { PlatformLayout } from "../components/platform/PlatformLayout";
import { DATA_SOURCE, findCountry, findRegion, GANGA_POINTS, INDIA_REGIONS, nearestRiver, QUIZ_CONTINENTS, RIVER_FACTS, RIVERS, type LonLat } from "../features/geography/geoData";
import { speak } from "../features/voice/speech";

const LAYER_LABELS: Record<keyof Layers, string> = {
  borders: "Country borders",
  continents: "Continent colours",
  rivers: "Major rivers",
  regions: "India's physical regions",
  monsoon: "Monsoon winds (Jun-Sep)",
  graticule: "Latitude grid, Equator and Tropics",
};

const VISIT_LABEL = (id: string) => {
  if (id.startsWith("river:")) return `Select the ${id.slice(6)} river`;
  if (id.startsWith("region:")) return `Select the ${INDIA_REGIONS.find((r) => `region:${r.id}` === id)?.name ?? id}`;
  if (id === "layer:monsoon") return "Turn on the monsoon layer";
  if (id === "ganga-source") return "Visit the Ganga's source";
  if (id === "ganga-mouth") return "Visit the Ganga's mouth";
  if (id === "quiz:continents") return "Find all seven continents";
  return id;
};

export default function GeographyPage() {
  const [params] = useSearchParams();
  const { lesson, error, retry } = useLesson("geography-explorer");
  const [missionIdx, setMissionIdx] = useState(params.get("set") === "world" ? 3 : 0);
  const [layers, setLayers] = useState<Layers>({ borders: true, continents: true, rivers: true, regions: true, monsoon: false, graticule: false });
  const [selection, setSelectionRaw] = useState<Selection>(null);
  const [activeRiver, setActiveRiver] = useState<string | null>(null);
  // A river stays "active" (highlighted, with source/mouth controls) while its points are visited.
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
  const lm = lesson?.missions[missionIdx];
  const guide = useGuideMission(lm?.id ?? "geo_ganga", lm?.required_visits ?? [], visited);
  const visit = (id: string) => setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
  const quizOn = lm?.id === "geo_world" && quizIdx < QUIZ_CONTINENTS.length;

  useEffect(() => {
    if (lm) speak(`${lm.title}. ${lm.objective} ${lm.prompt}`);
    if (lm?.id === "geo_monsoon" || lm?.id === "geo_compare" || lm?.id === "geo_ganga") setFocus([80, 22]);
  }, [lm]);

  const toggle = (k: keyof Layers) => {
    setLayers((l) => {
      const next = { ...l, [k]: !l[k] };
      if (k === "monsoon" && next.monsoon) visit("layer:monsoon");
      return next;
    });
  };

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

  const factIds = useMemo(() => {
    if (!selection) return ["map_note"];
    if (selection.type === "region") return INDIA_REGIONS.find((r) => r.id === selection.id)!.facts;
    if (selection.type === "river") return RIVER_FACTS[selection.name] ?? ["map_note"];
    if (selection.type === "point") return ["ganga", "ganga_mouth"];
    return selection.continent ? ["continents", "oceans"] : ["map_note"];
  }, [selection]);

  const items = (lm?.required_visits ?? []).map((id) => ({ id, label: VISIT_LABEL(id) }));

  return (
    <PlatformLayout title="Earth Explorer" fill>
      <div className="flex h-full flex-col">
        <nav aria-label="Geography missions" className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white/80 px-3 py-1.5">
          <Link to="/geography" className="mr-2 text-xs font-semibold text-slate-500 hover:underline">Geography</Link>
          {(lesson?.missions ?? []).map((m, i) => (
            <button key={m.id} onClick={() => setMissionIdx(i)} aria-current={i === missionIdx ? "step" : undefined} className={`rounded-full px-3 py-1 text-xs font-semibold ${i === missionIdx ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
              {i + 1}. {m.title}
            </button>
          ))}
        </nav>
        <div className="relative flex-1 overflow-y-auto lg:overflow-hidden">
          <div className="relative h-[50vh] w-full lg:absolute lg:inset-0 lg:h-auto">
            {flat ? (
              <FlatMap layers={layers} selection={selection} onPick={pick} />
            ) : (
              <SceneErrorBoundary fallback={<FlatMap layers={layers} selection={selection} onPick={pick} />}>
                <Globe layers={layers} selection={selection} activeRiver={activeRiver} focus={focus} onPick={pick} onPoint={pointVisit} />
              </SceneErrorBoundary>
            )}
          </div>
          <div className="pointer-events-none relative z-10 flex flex-col gap-3 p-3 lg:absolute lg:inset-0 lg:flex-row lg:items-start lg:justify-between">
            <div className="pointer-events-auto flex w-full flex-col gap-3 lg:max-h-full lg:w-[350px] lg:overflow-y-auto">
              <section className="panel flex flex-col gap-3">
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error} <button className="underline" onClick={retry}>Retry</button>
                  </p>
                )}
                {!lesson && !error && <p className="animate-pulse text-sm text-slate-500">Loading lesson...</p>}
                {lm && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Earth Explorer · {lesson!.grades}</p>
                    <h1 className="text-xl font-bold text-slate-900">{lm.title}</h1>
                    <p className="text-sm text-slate-600">{lm.objective}</p>
                  </div>
                )}
                {lm && <VisitChecklist items={items} visited={visited} />}
                {quizOn && (
                  <p className="rounded-lg bg-emerald-50 p-2 text-sm font-semibold text-emerald-900" aria-live="polite">
                    Find: {QUIZ_CONTINENTS[quizIdx] === "Oceania" ? "Oceania (Australia)" : QUIZ_CONTINENTS[quizIdx]} ({quizIdx + 1}/7). Click it on the globe.
                    {quizMsg && <span className="block font-normal text-slate-700">{quizMsg}</span>}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <button className="btn-secondary" onClick={() => setFocus([80, 22])}><Target size={14} aria-hidden /> Focus India</button>
                  <button className="btn-secondary" onClick={() => setFocus([20, 10])}><Globe2 size={14} aria-hidden /> Africa & Europe</button>
                  <button className="btn-secondary" aria-pressed={flat} onClick={() => setFlat(!flat)}><MapIcon size={14} aria-hidden /> {flat ? "3D globe" : "2D map"}</button>
                </div>
                <fieldset className="text-sm">
                  <legend className="font-semibold text-slate-800">Layers</legend>
                  {(Object.keys(LAYER_LABELS) as (keyof Layers)[]).map((k) => (
                    <label key={k} className="flex items-center gap-2">
                      <input type="checkbox" checked={layers[k]} onChange={() => toggle(k)} /> {LAYER_LABELS[k]}
                    </label>
                  ))}
                </fieldset>
                <label className="flex flex-col text-xs text-slate-600">
                  Select a river
                  <select
                    className="rounded border border-slate-300 px-2 py-1 text-sm"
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
                <label className="flex flex-col text-xs text-slate-600">
                  Select an Indian region
                  <select
                    className="rounded border border-slate-300 px-2 py-1 text-sm"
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
                    <button className="btn-secondary px-2 py-1 text-xs" onClick={() => pointVisit(GANGA_POINTS.source.id)}>▲ Go to source</button>
                    <button className="btn-secondary px-2 py-1 text-xs" onClick={() => pointVisit(GANGA_POINTS.mouth.id)}>▼ Go to mouth</button>
                  </div>
                )}
                {lesson && (
                  <>
                    <h2 className="text-sm font-semibold text-slate-800">
                      {selection ? (selection.type === "country" ? `${selection.name} (${selection.continent})` : selection.name) : "Click the globe to explore"}
                    </h2>
                    <FactCards lesson={lesson} ids={factIds} />
                    <SourcesPanel lesson={lesson} />
                    <p className="text-[11px] text-slate-500">{DATA_SOURCE} Educational map, not survey or navigation grade.</p>
                  </>
                )}
              </section>
            </div>
            <div className="pointer-events-auto w-full lg:max-h-full lg:w-[380px] lg:overflow-y-auto">
              <GuideCompanion
                intro={guide.explored ? "Great exploring. Now explain the relationship you found." : "Use the globe to complete the checklist, then explain what you found."}
                question={lm?.prompt}
                value={guide.explanation}
                onChange={guide.setExplanation}
                onSubmit={(t) => void guide.submit(t)}
                busy={guide.status === "loading"}
                feedback={guide.feedback}
                error={guide.error}
              />
              {guide.feedback && !guide.explored && <p className="panel mt-2 text-xs text-slate-600">Complete every item in the checklist to finish this mission.</p>}
              {guide.explored && guide.feedback?.understanding === "not_yet" && !guide.completed && (
                <button className="btn-secondary mt-2" onClick={() => void guide.finishAnyway()}>Finish mission anyway</button>
              )}
              {guide.completed && (
                <div className="panel mt-2 text-sm" role="status">
                  <p className="flex items-center gap-2 font-semibold text-emerald-700"><CheckCircle2 size={16} aria-hidden /> Mission complete</p>
                  <p className="text-slate-700">Explanation: {guide.feedback ? UNDERSTANDING_TEXT[guide.feedback.understanding] : "not reviewed"}</p>
                  <p className="text-xs text-slate-500">{guide.completed.saved ? "Verified and saved on the server." : "Saved on this device only."}</p>
                  {lesson && missionIdx < lesson.missions.length - 1 && (
                    <button className="btn-primary mt-2" onClick={() => setMissionIdx(missionIdx + 1)}>Next mission <ArrowRight size={14} aria-hidden /></button>
                  )}
                  <button className="btn-ghost mt-2" onClick={guide.reset}><RefreshCw size={14} aria-hidden /> Keep exploring</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PlatformLayout>
  );
}
