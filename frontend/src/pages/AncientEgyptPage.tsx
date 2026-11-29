import { ArrowLeft, ArrowRight, Eye, Footprints, Home, Layers, ScanEye } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { NileScene, PyramidScene, type Season } from "../components/history/EgyptScenes";
import { GizaWorld } from "../components/history/GizaWorld";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { FactCards, SceneFailed, SourcesPanel, useGuideMission, useLesson, VisitChecklist } from "../components/learning/LessonKit";
import { ChiragDrawerContent, useCompanionLoop, VoiceDock } from "../components/world/CompanionKit";
import { MissionOutcome } from "../components/world/MissionOutcome";
import { WorldShell } from "../components/world/WorldShell";
import { EGYPT_TIMELINE, SITE_MARKERS, VIEWPOINTS, type GizaView } from "../features/history/egypt/giza";
import { ROOMS, ROUTE_NEXT, SEGMENTS, STATIONS, PYRAMID } from "../features/history/egypt/pyramidData";
import { speak } from "../features/voice/speech";

const MISSIONS = ["egypt_giza", "egypt_interior", "egypt_materials", "egypt_nile", "egypt_evidence"] as const;
type MissionId = (typeof MISSIONS)[number];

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
function Minimap({ station, visited, onStation }: { station: string; visited: Set<string>; onStation: (id: string) => void }) {
  const W = 240;
  const H = 175;
  const sx = (x: number) => W / 2 - (x / (PYRAMID.halfBase * 1.05)) * (W / 2); // north on the left
  const sy = (y: number) => H - 22 - (y / PYRAMID.height) * (H - 40);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded-lg bg-amber-50" role="group" aria-label="Section map of the Great Pyramid. North is on the left.">
      <polygon points={`${sx(PYRAMID.halfBase)},${sy(0)} ${sx(0)},${sy(PYRAMID.height)} ${sx(-PYRAMID.halfBase)},${sy(0)}`} fill="#f2e3c2" stroke="#b08d57" />
      <line x1={0} x2={W} y1={sy(0)} y2={sy(0)} stroke="#8b7355" strokeDasharray="3 3" />
      {SEGMENTS.map((s) => (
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
          <circle cx={sx(s.look[0])} cy={sy(s.look[1])} r={s.id === station ? 6 : 4} fill={s.id === station ? "#f59e0b" : visited.has(s.id) ? "#10b981" : "#fff"} stroke="#0f172a" strokeWidth={1.2} />
        </g>
      ))}
      <text x={4} y={12} fontSize={9} fill="#475569">N ←</text>
      <text x={W - 26} y={12} fontSize={9} fill="#475569">→ S</text>
      <text x={4} y={H - 6} fontSize={8} fill="#7c3aed">dashed purple = detected, not entered</text>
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
      <p className="mt-1 text-[10px] text-slate-500">Conventional chronology; exact reign dates are uncertain by decades.</p>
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
      <figcaption className="text-[10px] text-slate-500">Schematic, not to scale. In Akhet the flood covered the fields and left fertile silt.</figcaption>
    </figure>
  );
}

const VIEW_NOTE: Record<GizaView, string> = {
  today: "Today: present heights. Khafre still keeps casing stones near its top; the rest of the casing was removed in later centuries. Menkaure keeps some of its red granite lower courses.",
  "old-kingdom": "Old Kingdom reconstruction: smooth limestone casing, full heights, granite lower courses on Menkaure. The pyramidion (apex) is shown as unknown, because its material and form are not established.",
};

// ------------------------------------------------------------------------------- page
export default function AncientEgyptPage() {
  const { lesson, error, retry } = useLesson("history-ancient-egypt");
  const [mission, setMission] = useState<MissionId>("egypt_giza");
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [giza, setGiza] = useState<string | null>(null);
  const [gizaView, setGizaView] = useState<GizaView>("today");
  const [viewpoint, setViewpoint] = useState("overview");
  const [mode, setMode] = useState<"section" | "walk">("section");
  const [station, setStation] = useState("entrance");
  const [showVoids, setShowVoids] = useState(false);
  const [season, setSeason] = useState<Season>("akhet");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<Record<string, string>>({});
  const [sortChecked, setSortChecked] = useState(false);
  const [webgl] = useState(hasWebGL);

  const visit = (id: string) => setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
  const lm = lesson?.missions.find((m) => m.id === mission);
  const guide = useGuideMission(mission, lm?.required_visits ?? [], visited, {}, lm?.allowed_visits ?? []);
  const loop = useCompanionLoop(mission, guide.feedback);
  const interior = mission === "egypt_interior" || mission === "egypt_materials";

  useEffect(() => {
    if (lm) speak(`${lm.title}. ${lm.objective} ${lm.prompt}`);
  }, [lm]);

  const goStation = (id: string) => {
    setStation(id);
    setMode("walk");
    visit(id);
    const s = STATIONS.find((x) => x.id === id)!;
    speak(`${s.label}. ${s.direction}`);
  };
  const selectGiza = (id: string) => {
    setGiza(id);
    visit(id);
    const s = SITE_MARKERS.find((x) => x.id === id);
    if (s) speak(s.label);
  };
  const chooseView = (v: GizaView) => {
    setGizaView(v);
    visit(`view:${v}`);
    speak(VIEW_NOTE[v]);
  };
  const chooseSeason = (s: Season) => {
    setSeason(s);
    visit(s);
    speak(SEASONS.find((x) => x.id === s)!.text);
  };
  const toggleVoids = () => {
    setShowVoids((v) => !v);
    if (!showVoids) visit("overlay:voids");
  };

  const st = STATIONS.find((s) => s.id === station)!;
  const prevStation = Object.entries(ROUTE_NEXT).find(([, next]) => next.includes(station))?.[0];

  // Keyboard walking: Up/Right = next station, Down/Left = previous (ignored while typing).
  useEffect(() => {
    if (!interior || mode !== "walk") return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;
      if ((e.key === "ArrowUp" || e.key === "ArrowRight") && ROUTE_NEXT[station]?.[0]) goStation(ROUTE_NEXT[station][0]);
      else if ((e.key === "ArrowDown" || e.key === "ArrowLeft") && prevStation) goStation(prevStation);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interior, mode, station, prevStation]);

  const sortCorrect = SORT_CARDS.every((c) => sort[c.id] === c.answer);
  useEffect(() => {
    if (sortChecked && sortCorrect) visit("sort-complete");
  }, [sortChecked, sortCorrect]);

  const visitItems = useMemo(() => {
    const label = (id: string) =>
      SITE_MARKERS.find((g) => g.id === id)?.label ?? STATIONS.find((s) => s.id === id)?.label ?? SEASONS.find((s) => s.id === id)?.label ?? (id === "sort-complete" ? "Sort all six claims correctly" : id);
    return (lm?.required_visits ?? []).map((id) => ({ id, label: label(id) }));
  }, [lm]);

  const factIds =
    mission === "egypt_giza"
      ? SITE_MARKERS.find((g) => g.id === giza)?.facts ?? (gizaView === "old-kingdom" ? ["old_kingdom_view", "capstone", "casing"] : ["khufu", "giza_terrain", "orientation"])
      : interior
        ? mode === "walk"
          ? mission === "egypt_materials"
            ? [...new Set([...st.factIds.slice(0, 1), "kings", "subterranean"])]
            : st.factIds
          : ["model", "bigvoid", "nfcorridor"]
        : mission === "egypt_nile"
          ? ["kemet", "seasons"]
          : ["model"];

  let scene: JSX.Element;
  if (!webgl) scene = <div className="grid h-full place-items-center bg-amber-50 p-4 text-sm text-slate-600">3D view unavailable. Use the section map, station list and fact cards: every mission still works.</div>;
  else if (mission === "egypt_giza") scene = <GizaWorld view={gizaView} selected={giza} visited={visited} onSelect={selectGiza} viewpoint={viewpoint} />;
  else if (mission === "egypt_nile") scene = <NileScene season={season} />;
  else scene = <PyramidScene mode={mission === "egypt_evidence" ? "section" : mode} station={station} visited={visited} onStation={goStation} showVoids={showVoids} />;

  const toolbar =
    mission === "egypt_giza" ? (
      <>
        {(["today", "old-kingdom"] as GizaView[]).map((v) => (
          <button key={v} className={`chip ${gizaView === v ? "chip-on" : "chip-off"}`} aria-pressed={gizaView === v} onClick={() => chooseView(v)}>
            {v === "today" ? "Today" : "Old Kingdom (reconstruction)"}
          </button>
        ))}
        <button className="chip chip-off" onClick={() => (setGiza(null), setViewpoint("overview"))}>
          <Eye size={14} aria-hidden /> Overview
        </button>
      </>
    ) : interior ? (
      <>
        <button className={`chip ${mode === "section" ? "chip-on" : "chip-off"}`} aria-pressed={mode === "section"} onClick={() => setMode("section")}>
          <Layers size={14} aria-hidden /> Section
        </button>
        <button className={`chip ${mode === "walk" ? "chip-on" : "chip-off"}`} aria-pressed={mode === "walk"} onClick={() => goStation(mode === "walk" ? station : "entrance")}>
          <Footprints size={14} aria-hidden /> {mode === "walk" ? "Walking inside" : "Enter the pyramid"}
        </button>
        <button className={`chip ${showVoids ? "chip-on" : "chip-off"}`} aria-pressed={showVoids} onClick={toggleVoids} title="Spaces detected by muon imaging: not walkable">
          <ScanEye size={14} aria-hidden /> Detected voids
        </button>
      </>
    ) : null;

  const rail = (
    <>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error} <button className="underline" onClick={retry}>Retry</button>
        </p>
      )}
      {!lesson && !error && <p className="animate-pulse text-sm text-ink-400">Loading lesson...</p>}
      {lm && (
        <>
          <div>
            <h2 className="font-display text-lg text-warm">{lm.title}</h2>
            <p className="text-sm text-ink-400">{lm.objective}</p>
          </div>
          <div className="card-paper">
            <VisitChecklist items={visitItems} visited={visited} />
          </div>
        </>
      )}

      {mission === "egypt_giza" && (
        <>
          <div className="flex flex-wrap gap-1">
            {SITE_MARKERS.map((g) => (
              <button key={g.id} className={`chip ${giza === g.id ? "chip-on" : "chip-off"}`} onClick={() => selectGiza(g.id)}>
                {visited.has(g.id) ? "✓ " : ""}
                {g.label}
              </button>
            ))}
          </div>
          <label className="flex flex-col gap-1 text-xs text-ink-400">
            Viewpoint
            <select className="rounded border border-white/15 bg-ink-800 px-2 py-1 text-sm text-warm" value={viewpoint} onChange={(e) => (setGiza(null), setViewpoint(e.target.value))}>
              {VIEWPOINTS.map((v) => (
                <option key={v.id} value={v.id}>{v.label}</option>
              ))}
            </select>
          </label>
          <div className="card-paper text-xs text-slate-700">
            <p className="font-semibold text-slate-900">{gizaView === "today" ? "Today" : "Old Kingdom reconstruction"}</p>
            <p>{VIEW_NOTE[gizaView]}</p>
            <ul className="mt-1 space-y-0.5 text-[11px]">
              <li><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#e2cfa8]" />Exposed core blocks (evidence)</li>
              <li><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#f4ead4]" />Smooth limestone casing ({gizaView === "today" ? "surviving on Khafre: evidence" : "reconstruction"})</li>
              <li><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-[#c79a8e]" />Red granite courses, Menkaure (evidence)</li>
              <li><span className="mr-1 inline-block h-2 w-2 rounded-sm bg-rose-700" />Apex: unknown (never modelled as a capstone)</li>
            </ul>
            <p className="mt-1 text-[10px] text-slate-500">Ground: Terrain Tiles (SRTM-derived, ~28 m grid), pyramid footprints levelled. Monuments placed from published coordinates; causeway, mastaba fields and workers' town outlines are approximate.</p>
          </div>
          <Timeline />
        </>
      )}

      {interior && (
        <>
          <div className="card-paper">
            <Minimap station={station} visited={visited} onStation={goStation} />
          </div>
          {mission === "egypt_materials" && (
            <div className="card-paper text-xs text-slate-700">
              <p className="font-semibold text-slate-900">Materials key</p>
              <p><strong>Limestone</strong>: most passages, the Grand Gallery and the 'Queen's Chamber'.</p>
              <p><strong>Red granite</strong> (brought from Aswan): the King's Chamber, antechamber and the plugging blocks.</p>
              <p><strong>Bedrock</strong>: the Subterranean Chamber, cut into the rock below the pyramid.</p>
            </div>
          )}
          {mode === "walk" && (
            <div className="card-paper text-sm" aria-live="polite">
              <p className="font-semibold text-amber-900">You are here: {st.label}</p>
              <p className="text-slate-700">{st.direction}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {prevStation && (
                  <button className="btn-ghost px-2 py-1 text-xs" onClick={() => goStation(prevStation)}>
                    <ArrowLeft size={12} aria-hidden /> Back
                  </button>
                )}
                {ROUTE_NEXT[station].map((n) => (
                  <button key={n} className="btn-secondary px-2 py-1 text-xs" onClick={() => goStation(n)}>
                    {STATIONS.find((s) => s.id === n)!.label} <ArrowRight size={12} aria-hidden />
                  </button>
                ))}
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => goStation("entrance")}>
                  <Home size={12} aria-hidden /> Return to entrance
                </button>
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setMode("section")}>
                  <Layers size={12} aria-hidden /> Return to exterior section
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">Drag to look around. Arrow keys move between stations. Lighting is a modern visualisation light, not ancient lighting.</p>
            </div>
          )}
          {mode === "walk" && st.question && (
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
        </>
      )}

      {mission === "egypt_nile" && (
        <>
          <div role="radiogroup" aria-label="Season" className="flex flex-col gap-1">
            {SEASONS.map((s) => (
              <button key={s.id} role="radio" aria-checked={season === s.id} onClick={() => chooseSeason(s.id)} className={`rounded-lg border px-3 py-2 text-left text-sm ${season === s.id ? "border-world bg-world/20 text-warm" : "border-white/10 bg-white/5 text-warm"}`}>
                <strong>{visited.has(s.id) ? "✓ " : ""}{s.label}</strong>
                <span className="block text-xs text-ink-400">{s.text}</span>
              </button>
            ))}
          </div>
          <NileSection season={season} />
        </>
      )}

      {mission === "egypt_evidence" && (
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

      {lesson && (
        <>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">What we know here</h3>
          <FactCards lesson={lesson} ids={factIds} />
          <SourcesPanel lesson={lesson} />
        </>
      )}
    </>
  );

  const idx = MISSIONS.indexOf(mission);
  return (
    <WorldShell
      world="egypt"
      kicker={`Ancient Egypt · ${lesson?.grades ?? "Classes 6-8"}`}
      title={mission === "egypt_giza" ? "The Giza Plateau" : interior ? "Inside the Great Pyramid" : mission === "egypt_nile" ? "The Nile Valley" : "How Do We Know?"}
      backTo={{ to: "/history", label: "History" }}
      missions={(lesson?.missions ?? []).map((m) => ({ id: m.id, label: m.title }))}
      activeMission={mission}
      onMission={(id) => setMission(id as MissionId)}
      progress={lm ? { done: lm.required_visits.filter((v) => visited.has(v)).length, total: lm.required_visits.length } : undefined}
      toolbar={toolbar}
      scene={
        <SceneErrorBoundary key={mission} fallback={<SceneFailed />}>
          {scene}
        </SceneErrorBoundary>
      }
      rail={rail}
      companion={
        <ChiragDrawerContent
          intro={guide.explored ? "You have explored the key places. Now explain what you found in the voice dock." : "Explore the highlighted places first, then explain what you discovered."}
          feedback={guide.feedback}
          error={guide.error}
          onAnswer={(q) => loop.answer(q, () => guide.setExplanation(""))}
          extra={
            <MissionOutcome
              explored={guide.explored}
              feedback={guide.feedback}
              completed={guide.completed}
              onFinishAnyway={() => void guide.finishAnyway()}
              onNext={idx >= 0 && idx < MISSIONS.length - 1 ? () => setMission(MISSIONS[idx + 1]) : undefined}
              onKeepExploring={guide.reset}
            />
          }
        />
      }
      dock={<VoiceDock question={loop.followUp ?? lm?.prompt} value={guide.explanation} onChange={guide.setExplanation} onSubmit={(t) => void guide.submit(t)} busy={guide.status === "loading"} focusToken={loop.focusToken} />}
    />
  );
}
