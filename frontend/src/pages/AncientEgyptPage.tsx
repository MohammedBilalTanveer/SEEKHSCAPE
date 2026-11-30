import { useLocation, useSearchParams } from "react-router-dom";
import { flushSync } from "react-dom";
import { useStore } from "zustand";
import { Eye, Footprints, Layers, ScanEye } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExplorationCanvas } from "../components/exploration/ExplorationCanvas";
import { ExplorationHUD } from "../components/exploration/ExplorationHUD";
import { Companion, InspectContent, MissionRail } from "../components/exploration/panels";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { FactCards, SceneFailed } from "../components/learning/LessonKit";
import { WorldShell } from "../components/world/WorldShell";
import { lockControl, playerLive, useExploration } from "../features/exploration/explorationStore";
import type { WorldInteractable } from "../features/exploration/types";
import { useExplorerMission } from "../features/exploration/useExplorerMission";
import { EGYPT_TIMELINE, type GizaView } from "../features/history/egypt/giza";
import { ROOMS, SEGMENTS, STATIONS, PYRAMID } from "../features/history/egypt/pyramidData";
import { chiragSays } from "../features/voice/voiceSession";
import { useWorldActions } from "../features/conversation/worldActions";
import { closeTopPanel, explainInspected } from "../features/worldActions/common";
import { describeEgypt, egyptControls, type EgyptPort } from "../features/worldActions/historyActions";
import { createEgyptStore } from "../features/worldActions/stores";
import { GIZA_SPOTS, gizaPlaced, GizaWalkScene, PYRAMID_SPOTS, PYRAMID_WORLD, PyramidWalkScene, useGizaTerrain } from "../worlds/EgyptWorlds";
import type { Season } from "../components/history/EgyptScenes";

// Reference models kept as optional overview / section views.
const NileScene = lazy(() => import("../components/history/EgyptScenes").then((m) => ({ default: m.NileScene })));
const PyramidScene = lazy(() => import("../components/history/EgyptScenes").then((m) => ({ default: m.PyramidScene })));
const GizaOverview = lazy(() => import("../components/history/GizaWorld").then((m) => ({ default: m.GizaWorld })));

type Place = "giza" | "interior" | "nile" | "evidence";
const PLACE_MISSION: Record<string, string> = { giza: "egypt_giza", interior: "egypt_interior", nile: "egypt_nile", evidence: "egypt_evidence" };
const placeOf = (mission: string | undefined): Place => (mission === "egypt_interior" || mission === "egypt_materials" ? "interior" : mission === "egypt_nile" ? "nile" : mission === "egypt_evidence" ? "evidence" : "giza");

export const SORT_CARDS = [
  { id: "c1", claim: "Khufu's name is painted in work-gang marks in the relieving chambers.", answer: "evidence", why: "The marks were found and recorded (Vyse, 1837)." },
  { id: "c2", claim: "The 'Queen's Chamber' was built for a queen's burial.", answer: "unsupported", why: "The name was given later; Egyptologists do not think a queen was buried there." },
  { id: "c3", claim: "A corridor about 9 m long lies behind the north-face chevron.", answer: "evidence", why: "Confirmed by muon imaging and published in 2023." },
  { id: "c4", claim: "Ramps were used to raise the stone blocks.", answer: "debated", why: "Most scholars think ramps were used, but which design is still debated." },
  { id: "c5", claim: "The Big Void above the Grand Gallery is a hidden treasure room.", answer: "unsupported", why: "The void was detected, but its shape and purpose are unknown. There is no evidence of treasure." },
  { id: "c6", claim: "The builders were organised, fed work crews rather than slaves.", answer: "debated", why: "This is the current interpretation of the workers' town and cemetery evidence." },
] as const;
const SORT_LABEL = { evidence: "Evidence", debated: "Interpretation / debated", unsupported: "Not supported" } as const;

const SEASONS: { id: Season; label: string; text: string }[] = [
  { id: "akhet", label: "Akhet (flood)", text: "The river rises and spreads over the fields, leaving dark fertile silt behind." },
  { id: "peret", label: "Peret (growing)", text: "The water goes down and farmers sow crops in the rich black soil." },
  { id: "shemu", label: "Shemu (harvest)", text: "Crops ripen and are harvested before the river rises again." },
];

// ------------------------------------------------------------------------------- minimap (section plan)
export function SectionMap({ visited, onStation, showVoids }: { visited: Set<string>; onStation: (id: string) => void; showVoids: boolean }) {
  const dot = useRef<SVGCircleElement>(null);
  const W = 240;
  const H = 175;
  const sx = (x: number) => W / 2 - (x / (PYRAMID.halfBase * 1.05)) * (W / 2); // north on the left
  const sy = (y: number) => H - 22 - (y / PYRAMID.height) * (H - 40);
  // "You are here": section x is north-positive, so it is the negated world z.
  useEffect(() => {
    const t = setInterval(() => {
      dot.current?.setAttribute("cx", String(sx(-playerLive.z)));
      dot.current?.setAttribute("cy", String(sy(playerLive.y + 0.8)));
    }, 120);
    return () => clearInterval(t);
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg bg-amber-50" role="group" aria-label="Section map of the Great Pyramid. North is on the left.">
      <polygon points={`${sx(PYRAMID.halfBase)},${sy(0)} ${sx(0)},${sy(PYRAMID.height)} ${sx(-PYRAMID.halfBase)},${sy(0)}`} fill="#f2e3c2" stroke="#b08d57" />
      <line x1={0} x2={W} y1={sy(0)} y2={sy(0)} stroke="#8b7355" strokeDasharray="3 3" />
      {SEGMENTS.filter((s) => showVoids || s.kind !== "uncertain").map((s) => (
        <line
          key={s.id}
          x1={sx(s.from[0])}
          y1={sy(s.from[1])}
          x2={sx(s.to[0])}
          y2={sy(s.to[1])}
          stroke={s.kind === "uncertain" ? "#a855f7" : s.kind === "shaft" || s.kind === "tunnel" ? "#94a3b8" : "#1d4ed8"}
          strokeWidth={s.kind === "gallery" ? 3.5 : 1.8}
          strokeDasharray={s.kind === "uncertain" || s.kind === "shaft" ? "3 2" : undefined}
        >
          <title>{s.label}</title>
        </line>
      ))}
      {ROOMS.map((r) => (
        <rect key={r.id} x={sx(r.center[0] + r.size[0] / 2)} y={sy(r.center[1] + r.size[2])} width={Math.max(3, (r.size[0] / (PYRAMID.halfBase * 1.05)) * (W / 2))} height={Math.max(2, (r.size[2] / PYRAMID.height) * (H - 40))} fill={r.accessible ? "#1d4ed8" : "#94a3b8"}>
          <title>{r.label}</title>
        </rect>
      ))}
      {STATIONS.map((s) => (
        <g key={s.id} role="button" tabIndex={0} aria-label={`Go to ${s.label}`} onClick={() => onStation(s.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onStation(s.id)} className="cursor-pointer">
          <circle cx={sx(s.look[0])} cy={sy(s.look[1])} r={4} fill={visited.has(s.id) ? "#10b981" : "#fff"} stroke="#0f172a" strokeWidth={1.2} />
        </g>
      ))}
      <circle ref={dot} r={5} fill="#f59e0b" stroke="#7c2d12" strokeWidth={1.5} pointerEvents="none" />
      <text x={4} y={12} fontSize={9} fill="#475569">N ←</text>
      <text x={W - 26} y={12} fontSize={9} fill="#475569">→ S</text>
      <text x={4} y={H - 6} fontSize={8} fill="#7c3aed">orange = you; dashed purple = detected, not entered</text>
    </svg>
  );
}

// ------------------------------------------------------------------------------- timeline + Nile section
function Timeline() {
  const min = -3100;
  const max = -2150;
  const pct = (y: number) => ((y - min) / (max - min)) * 100;
  return (
    <div className="card-paper text-xs">
      <p className="mb-1 font-semibold text-slate-900">When? (approximate)</p>
      <div className="flex flex-col gap-1">
        {EGYPT_TIMELINE.map((t) => (
          <div key={t.label}>
            <div className="flex justify-between text-[10px] text-slate-600">
              <span>{t.label}</span>
              <span>c. {-t.from}–{-t.to} BCE</span>
            </div>
            <div className="relative h-2 rounded bg-slate-200">
              <div className="absolute h-2 rounded bg-amber-600" style={{ left: `${pct(t.from)}%`, width: `${Math.max(1.5, pct(t.to) - pct(t.from))}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-1 text-[10px] text-slate-600">Conventional chronology; exact reign dates are uncertain by decades.</p>
    </div>
  );
}

/** Schematic cross-section of the Nile valley showing the season's water level. Not to scale. */
function NileSection({ season }: { season: Season }) {
  const water = season === "akhet" ? 40 : season === "peret" ? 58 : 64;
  const fieldColor = season === "akhet" ? "#6b8f9c" : season === "peret" ? "#4d8b31" : "#c9a74c";
  return (
    <figure className="card-paper">
      <svg viewBox="0 0 300 100" className="w-full" role="img" aria-label={`Cross-section of the Nile valley in the ${season} season`}>
        <path d="M0 30 L60 30 L80 55 L130 62 L150 70 L170 62 L220 55 L240 30 L300 30 L300 100 L0 100 Z" fill="#e2c28c" />
        <path d="M80 55 L130 62 L150 70 L170 62 L220 55 L220 60 L80 60 Z" fill="#3b2f22" />
        <path d={`M${season === "akhet" ? 78 : 130} ${water} L${season === "akhet" ? 222 : 170} ${water} L150 70 Z`} fill="#2f6f9f" opacity={0.85} />
        {season !== "akhet" && [95, 110, 190, 205].map((x) => <rect key={x} x={x} y={52} width={10} height={4} fill={fieldColor} />)}
        <text x={20} y={24} fontSize={8} fill="#7c5a35">Desert (red land)</text>
        <text x={95} y={80} fontSize={8} fill="#f8fafc">Black land (silt)</text>
        <text x={244} y={24} fontSize={8} fill="#7c5a35">Desert</text>
      </svg>
      <figcaption className="text-[10px] text-slate-600">Schematic, not to scale. In Akhet the flood covered the fields and left fertile silt.</figcaption>
    </figure>
  );
}

const VIEW_NOTE: Record<GizaView, string> = {
  today: "Today: present heights. Khafre still keeps casing stones near its top; the rest of the casing was removed in later centuries. Menkaure keeps some of its red granite lower courses.",
  "old-kingdom": "Old Kingdom reconstruction: smooth limestone casing, full heights, granite lower courses on Menkaure. The pyramidion (apex) is shown as unknown, because its material and form are not established.",
};

// ------------------------------------------------------------------------------- page
export default function AncientEgyptPage() {
  const [store] = useState(createEgyptStore);
  const { view, gizaView, showVoids, season } = useStore(store);
  const setView = useCallback((v: "walk" | "model") => store.setState({ view: v }), [store]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<Record<string, string>>({});
  const [sortChecked, setSortChecked] = useState(false);
  const [webgl] = useState(hasWebGL);
  const { surface, failed } = useGizaTerrain();
  const placed = useMemo(() => (surface ? gizaPlaced(surface) : null), [surface]);
  const gizaSpots = placed?.spots ?? GIZA_SPOTS;

  const label = useCallback(
    (id: string) => GIZA_SPOTS.find((g) => g.id === id)?.title ?? PYRAMID_SPOTS.find((s) => s.id === id)?.title ?? SEASONS.find((s) => s.id === id)?.label ?? (id === "sort-complete" ? "Sort all six claims correctly" : id),
    [],
  );
  const observed = useMemo(() => ({ view: gizaView, season }), [gizaView, season]);
  // Deep link from the conversation: ?place=interior | nile | evidence (giza by default).
  const [params] = useSearchParams();
  const { key } = useLocation();
  const firstKey = useRef(key);
  const placeParam = params.get("place");
  const m = useExplorerMission({ lessonId: "history-ancient-egypt", subjectId: "history", topicId: "ancient-egypt", worldId: "egypt", label, observed, initialMission: PLACE_MISSION[placeParam ?? ""] });
  useEffect(() => {
    // Opened without a place: the saved mission stays on first load; a later request for this address means Giza.
    const target = PLACE_MISSION[placeParam ?? (key !== firstKey.current ? "giza" : "")];
    if (target) m.setMission(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeParam, key]);
  const place = placeOf(m.lm?.id);
  const placeNow = useRef(place);
  placeNow.current = place;
  useEffect(() => {
    setView("walk");
    useExploration.getState().inspect(null);
  }, [place, setView]);

  const interactables = useMemo<WorldInteractable[]>(() => {
    const spots = place === "giza" ? gizaSpots : place === "interior" ? PYRAMID_SPOTS : [];
    return spots.map((s) => ({
      id: s.id,
      title: s.title,
      type: s.type ?? "inspect",
      prompt: s.prompt,
      pos: s.pos,
      range: s.range,
      through: s.through,
      onInteract: () => {
        if (s.type === "enter") {
          lockControl.release();
          m.setMission(s.id === "enter" ? "egypt_interior" : "egypt_giza");
        } else m.inspect(s.id, s.title, s.facts[0]);
      },
    }));
  }, [place, gizaSpots, m.inspect, m.setMission]); // eslint-disable-line react-hooks/exhaustive-deps

  const spots = place === "interior" ? PYRAMID_SPOTS : gizaSpots;
  const port: EgyptPort = {
    store,
    spots,
    lesson: m.lesson,
    visit: m.visit,
    walking: () => webgl && store.getState().view === "walk",
    place: () => placeNow.current,
    // rendered at once, so the handler can check where the learner really is
    go: (to) => flushSync(() => m.setMission(PLACE_MISSION[to])),
    viewNote: VIEW_NOTE,
    seasons: SEASONS,
  };
  useWorldActions({
    // The Nile valley and the evidence room have no walkable scene that would name their world.
    conversationWorld: place === "nile" ? "egypt-nile" : place === "evidence" ? "egypt-evidence" : webgl ? null : place === "interior" ? "pyramid-interior" : "giza",
    controls: egyptControls(port),
    describe: () => describeEgypt(port, m.missing[0] ? label(m.missing[0]) : null),
    closePanel: closeTopPanel,
    explainFocus: () => explainInspected(port, chiragSays, m.explainFocus),
    showHint: m.showHint,
  });
  const target = spots.find((s) => s.id === m.missing[0]);
  const objective = target && (place === "giza" || place === "interior") ? { pos: target.pos, label: target.title } : null;

  const chooseView = (v: GizaView) => {
    store.setState({ gizaView: v });
    m.visit(`view:${v}`);
    chiragSays(VIEW_NOTE[v]);
  };
  const chooseSeason = (s: Season) => {
    store.setState({ season: s });
    m.visit(s);
    chiragSays(SEASONS.find((x) => x.id === s)!.text);
  };
  const toggleVoids = () => {
    store.setState({ showVoids: !showVoids });
    if (!showVoids) m.visit("overlay:voids");
  };
  const goStation = (id: string) => {
    const w = PYRAMID_WORLD.waypoints.find((x) => x.id === id || (id === "ante" && x.id === "gallery-top"));
    if (!w) return;
    const st = useExploration.getState();
    st.goTo(w.pos, w.yaw);
    st.inspect(null);
    st.setMode("explore");
    st.say(`Moved to: ${w.label}`);
  };

  const sortCorrect = SORT_CARDS.every((c) => sort[c.id] === c.answer);
  useEffect(() => {
    if (sortChecked && sortCorrect) m.visit("sort-complete");
  }, [sortChecked, sortCorrect]); // eslint-disable-line react-hooks/exhaustive-deps

  const fallback = (
    <div className="absolute inset-0 overflow-y-auto p-4 pb-40 pt-24">
      <div className="mx-auto max-w-xl">
        <div className="mb-3 h-20">
          <SceneFailed />
        </div>
        <ul className="grid gap-2">
          {interactables.map((i) => (
            <li key={i.id}>
              <button className="btn-shell w-full justify-start" onClick={i.onInteract}>
                {m.visited.has(i.id) ? "✓ " : ""}
                {i.prompt}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
  const walk = webgl && view === "walk" && ((place === "giza" && placed && !failed) || place === "interior");
  const def = place === "interior" ? PYRAMID_WORLD : placed?.def;

  let scene: JSX.Element;
  if (!webgl) scene = fallback;
  else if (walk && place === "giza" && surface && def)
    scene = (
      <ExplorationCanvas key="giza" def={def} interactables={interactables} fallback={fallback} background="#dfd3bc" fog={["#e2d5bd", 500, 3400]} far={6000} near={0.1} objective={objective?.pos ?? null} beaconHeight={60} exposure={1.05}>
        <GizaWalkScene surface={surface} view={gizaView} />
      </ExplorationCanvas>
    );
  else if (walk && place === "interior")
    scene = (
      <ExplorationCanvas key="interior" def={PYRAMID_WORLD} interactables={interactables} fallback={fallback} background="#0d0a07" fog={["#0d0a07", 10, 46]} far={90} near={0.04} fov={74} exposure={1.35}>
        <PyramidWalkScene />
      </ExplorationCanvas>
    );
  else
    scene = (
      <SceneErrorBoundary key={place} fallback={fallback}>
        <Suspense fallback={<p className="p-6 text-sm">Loading...</p>}>
          {place === "nile" ? (
            <NileScene season={season} />
          ) : place === "giza" ? (
            view === "model" || failed ? <GizaOverview view={gizaView} selected={null} visited={m.visited} onSelect={(id) => m.visit(id)} viewpoint="overview" /> : <p className="grid h-full place-items-center text-sm">Loading Giza&apos;s elevation data...</p>
          ) : (
            <PyramidScene mode="section" station="entrance" visited={m.visited} onStation={(id) => (setView("walk"), setTimeout(() => goStation(id), 400))} showVoids={showVoids} />
          )}
        </Suspense>
      </SceneErrorBoundary>
    );

  const toolbar =
    place === "giza" ? (
      <>
        {(["today", "old-kingdom"] as GizaView[]).map((v) => (
          <button key={v} className={`chip ${gizaView === v ? "chip-on" : "chip-off"}`} aria-pressed={gizaView === v} onClick={() => chooseView(v)}>
            {v === "today" ? "Today" : "Old Kingdom"}
          </button>
        ))}
        <button className="chip chip-off" onClick={() => setView(view === "walk" ? "model" : "walk")}>
          {view === "walk" ? <Eye size={14} aria-hidden /> : <Footprints size={14} aria-hidden />} {view === "walk" ? "Overview model" : "Back to walking"}
        </button>
      </>
    ) : place === "interior" ? (
      <>
        <button className="chip chip-off" onClick={() => setView(view === "walk" ? "model" : "walk")}>
          {view === "walk" ? <Layers size={14} aria-hidden /> : <Footprints size={14} aria-hidden />} {view === "walk" ? "Cutaway" : "Back inside"}
        </button>
        <button className={`chip ${showVoids ? "chip-on" : "chip-off"}`} aria-pressed={showVoids} onClick={toggleVoids} title="Spaces detected by muon imaging: shown on the section only, never walkable">
          <ScanEye size={14} aria-hidden /> Detected voids
        </button>
        <button className="chip chip-off" onClick={() => m.setMission("egypt_giza")}>Return to the plateau</button>
      </>
    ) : null;

  const sectionMap = (
    <div className="card-paper">
      <SectionMap visited={m.visited} onStation={goStation} showVoids={showVoids} />
      <p className="text-[10px] text-slate-600">Cutaway looking east. Select a dot to go to that place.</p>
    </div>
  );

  const rail = (
    <MissionRail m={m}>
      {place === "giza" && (
        <>
          <div className="card-paper text-xs text-slate-700">
            <p className="font-semibold text-slate-900">{gizaView === "today" ? "Today" : "Old Kingdom reconstruction"}</p>
            <p>{VIEW_NOTE[gizaView]}</p>
            <p className="mt-1 text-[10px] text-slate-600">Ground: Terrain Tiles (SRTM-derived, ~28 m grid), levelled under monuments. Monuments at published coordinates; causeway, temples, mastaba fields and workers&apos; town are simplified and approximate.</p>
          </div>
          <Timeline />
        </>
      )}
      {place === "interior" && (
        <>
          {sectionMap}
          {m.lm?.id === "egypt_materials" && (
            <div className="card-paper text-xs text-slate-700">
              <p className="font-semibold text-slate-900">Materials key</p>
              <p><strong>Limestone</strong>: most passages, the Grand Gallery and the &apos;Queen&apos;s Chamber&apos;.</p>
              <p><strong>Red granite</strong> (brought from Aswan): the King&apos;s Chamber, antechamber and the plugging blocks.</p>
              <p><strong>Bedrock</strong>: the Subterranean Chamber, cut into the rock below the pyramid.</p>
            </div>
          )}
          {m.lesson && showVoids && <FactCards lesson={m.lesson} ids={["bigvoid", "nfcorridor"]} />}
        </>
      )}
      {place === "nile" && (
        <>
          <div role="radiogroup" aria-label="Season" className="flex flex-col gap-1">
            {SEASONS.map((s) => (
              <button key={s.id} role="radio" aria-checked={season === s.id} onClick={() => chooseSeason(s.id)} className={`rounded-lg border px-3 py-2 text-left text-sm ${season === s.id ? "border-world bg-world/20 text-warm" : "border-white/10 bg-white/5 text-warm"}`}>
                <strong>{m.visited.has(s.id) ? "✓ " : ""}{s.label}</strong>
                <span className="block text-xs text-ink-400">{s.text}</span>
              </button>
            ))}
          </div>
          <NileSection season={season} />
          {m.lesson && <FactCards lesson={m.lesson} ids={["kemet", "seasons"]} />}
        </>
      )}
      {place === "evidence" && (
        <div className="flex flex-col gap-2 text-sm">
          <p className="text-ink-400">Sort each claim. Then explain one of them to Chirag.</p>
          {SORT_CARDS.map((c) => (
            <div key={c.id} className="card-paper">
              <p className="text-slate-800">{c.claim}</p>
              <select
                aria-label={`Category for: ${c.claim}`}
                className="mt-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800"
                value={sort[c.id] ?? ""}
                onChange={(e) => {
                  setSortChecked(false);
                  setSort((x) => ({ ...x, [c.id]: e.target.value }));
                }}
              >
                <option value="">Choose...</option>
                {Object.entries(SORT_LABEL).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
              {sortChecked && (
                <p className={`mt-1 text-xs ${sort[c.id] === c.answer ? "text-emerald-700" : "text-amber-800"}`}>
                  {sort[c.id] === c.answer ? "✓ " : `✗ It is: ${SORT_LABEL[c.answer]}. `}
                  {c.why}
                </p>
              )}
            </div>
          ))}
          <button className="btn-world self-start" onClick={() => setSortChecked(true)} disabled={Object.keys(sort).length < SORT_CARDS.length}>
            Check my sorting
          </button>
        </div>
      )}
    </MissionRail>
  );

  const inspect = (id: string) => {
    const s = spots.find((x) => x.id === id);
    const st = place === "interior" ? STATIONS.find((x) => x.id === id) : undefined;
    return (
      <InspectContent m={m} facts={s?.facts ?? []}>
        {st?.question && (
          <fieldset className="card-paper text-sm">
            <legend className="px-1 font-semibold text-slate-800">Quick check: {st.question.q}</legend>
            {st.question.options.map((o, i) => (
              <label key={o} className="flex items-center gap-2 text-slate-800">
                <input type="radio" name={`q-${st.id}`} checked={answers[st.id] === i} onChange={() => setAnswers((a) => ({ ...a, [st.id]: i }))} /> {o}
              </label>
            ))}
            {answers[st.id] !== undefined && (
              <p className={`mt-1 text-xs ${answers[st.id] === st.question.answer ? "text-emerald-700" : "text-amber-800"}`}>
                {answers[st.id] === st.question.answer ? "Correct. " : "Not quite. "}
                {st.question.why}
              </p>
            )}
          </fieldset>
        )}
      </InspectContent>
    );
  };

  return (
    <WorldShell
      world="egypt"
      kicker={`Ancient Egypt · ${m.lesson?.grades ?? "Classes 6-8"}`}
      title={place === "giza" ? "The Giza Plateau" : place === "interior" ? "Inside the Great Pyramid" : place === "nile" ? "The Nile Valley" : "How Do We Know?"}
      backTo={{ to: "/history", label: "History" }}
      missions={m.missions}
      activeMission={m.lm?.id}
      onMission={m.setMission}
      progress={m.progress}
      objective={m.objective}
      toolbar={toolbar}
      offline={m.offline}
      openRail={place === "nile" || place === "evidence"}
      scene={scene}
      hud={walk && def ? <ExplorationHUD key={def.id} def={def} interactables={interactables} inspect={inspect} objective={place === "giza" ? objective : null} visited={m.visited} map={place === "interior" ? sectionMap : undefined} /> : undefined}
      companionSignal={m.guide.feedback}
      rail={rail}
      companion={<Companion m={m} intro={place === "interior" ? "Take your time. Inspect each passage and chamber, and I will ask you about the one you are in." : "Explore the plateau. When you inspect a monument, I will ask you about it."} />}
    />
  );
}
