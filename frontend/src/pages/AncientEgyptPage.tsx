import { ArrowLeft, ArrowRight, CheckCircle2, Footprints, Home, Layers, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GuideCompanion } from "../components/companion/GuideCompanion";
import { GIZA_SITES, GizaScene, NileScene, PyramidScene, type Season } from "../components/history/EgyptScenes";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { FactCards, SceneFailed, SourcesPanel, useGuideMission, useLesson, VisitChecklist } from "../components/learning/LessonKit";
import { PlatformLayout } from "../components/platform/PlatformLayout";
import { UNDERSTANDING_TEXT } from "../components/mission/Screens";
import { ROOMS, ROUTE_NEXT, SEGMENTS, STATIONS, PYRAMID } from "../features/history/egypt/pyramidData";
import { speak } from "../features/voice/speech";

const MISSIONS = ["egypt_giza", "egypt_interior", "egypt_nile", "egypt_evidence"] as const;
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

// ------------------------------------------------------------------------------- page
export default function AncientEgyptPage() {
  const { lesson, error, retry } = useLesson("history-ancient-egypt");
  const [mission, setMission] = useState<MissionId>("egypt_giza");
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [giza, setGiza] = useState<string | null>(null);
  const [mode, setMode] = useState<"section" | "walk">("section");
  const [station, setStation] = useState("entrance");
  const [season, setSeason] = useState<Season>("akhet");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [sort, setSort] = useState<Record<string, string>>({});
  const [sortChecked, setSortChecked] = useState(false);
  const [webgl] = useState(hasWebGL);

  const visit = (id: string) => setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
  const lm = lesson?.missions.find((m) => m.id === mission);
  const guide = useGuideMission(mission, lm?.required_visits ?? [], visited);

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
  };
  const chooseSeason = (s: Season) => {
    setSeason(s);
    visit(s);
    speak(SEASONS.find((x) => x.id === s)!.text);
  };

  const st = STATIONS.find((s) => s.id === station)!;
  const prevStation = Object.entries(ROUTE_NEXT).find(([, next]) => next.includes(station))?.[0];
  const sortCorrect = SORT_CARDS.every((c) => sort[c.id] === c.answer);
  useEffect(() => {
    if (sortChecked && sortCorrect) visit("sort-complete");
  }, [sortChecked, sortCorrect]);

  const visitItems = useMemo(() => {
    const label = (id: string) =>
      GIZA_SITES.find((g) => g.id === id)?.label ?? STATIONS.find((s) => s.id === id)?.label ?? SEASONS.find((s) => s.id === id)?.label ?? (id === "sort-complete" ? "Sort all six claims correctly" : id);
    return (lm?.required_visits ?? []).map((id) => ({ id, label: label(id) }));
  }, [lm]);

  const factIds =
    mission === "egypt_giza"
      ? GIZA_SITES.find((g) => g.id === giza)?.facts ?? ["khufu", "model"]
      : mission === "egypt_interior"
        ? mode === "walk"
          ? st.factIds
          : ["model", "bigvoid", "nfcorridor"]
        : mission === "egypt_nile"
          ? ["kemet", "seasons"]
          : ["model"];

  let scene: JSX.Element;
  if (!webgl) scene = <div className="grid h-full place-items-center bg-amber-50 p-4 text-sm text-slate-600">3D view unavailable. Use the section map, station list and fact cards: every mission still works.</div>;
  else if (mission === "egypt_giza") scene = <GizaScene selected={giza} visited={visited} onSelect={selectGiza} />;
  else if (mission === "egypt_nile") scene = <NileScene season={season} />;
  else scene = <PyramidScene mode={mission === "egypt_evidence" ? "section" : mode} station={station} visited={visited} onStation={goStation} />;

  return (
    <PlatformLayout title="Ancient Egypt" fill>
      <div className="flex h-full flex-col">
        <nav aria-label="Egypt missions" className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white/80 px-3 py-1.5">
          <Link to="/history" className="mr-2 text-xs font-semibold text-slate-500 hover:underline">History</Link>
          {(lesson?.missions ?? []).map((m, i) => (
            <button
              key={m.id}
              onClick={() => setMission(m.id as MissionId)}
              aria-current={m.id === mission ? "step" : undefined}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${m.id === mission ? "bg-amber-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
            >
              {i + 1}. {m.title}
            </button>
          ))}
        </nav>
        <div className="relative flex-1 overflow-y-auto lg:overflow-hidden">
          <div className="relative h-[50vh] w-full lg:absolute lg:inset-0 lg:h-auto">
            <SceneErrorBoundary key={mission} fallback={<SceneFailed />}>
              {scene}
            </SceneErrorBoundary>
          </div>
          <div className="pointer-events-none relative z-10 flex flex-col gap-3 p-3 lg:absolute lg:inset-0 lg:flex-row lg:items-start lg:justify-between">
            <div className="pointer-events-auto flex w-full flex-col gap-3 lg:max-h-full lg:w-[360px] lg:overflow-y-auto">
              <section className="panel flex flex-col gap-3">
                {error && (
                  <p role="alert" className="text-sm text-red-700">
                    {error} <button className="underline" onClick={retry}>Retry</button>
                  </p>
                )}
                {!lesson && !error && <p className="animate-pulse text-sm text-slate-500">Loading lesson...</p>}
                {lm && (
                  <>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">Ancient Egypt · {lesson!.grades}</p>
                      <h1 className="text-xl font-bold text-slate-900">{lm.title}</h1>
                      <p className="text-sm text-slate-600">{lm.objective}</p>
                    </div>
                    <VisitChecklist items={visitItems} visited={visited} />
                  </>
                )}

                {mission === "egypt_giza" && (
                  <div className="flex flex-wrap gap-1">
                    {GIZA_SITES.map((g) => (
                      <button key={g.id} className={`rounded-full px-2 py-1 text-xs font-semibold ${giza === g.id ? "bg-amber-500 text-white" : "bg-slate-100 text-slate-700"}`} onClick={() => selectGiza(g.id)}>
                        {g.label}
                      </button>
                    ))}
                  </div>
                )}

                {mission === "egypt_interior" && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-secondary" aria-pressed={mode === "section"} onClick={() => setMode("section")}>
                        <Layers size={14} aria-hidden /> Section view
                      </button>
                      <button className="btn-primary" onClick={() => goStation(mode === "walk" ? station : "entrance")}>
                        <Footprints size={14} aria-hidden /> {mode === "walk" ? "Walking inside" : "Enter the pyramid"}
                      </button>
                    </div>
                    <Minimap station={station} visited={visited} onStation={goStation} />
                    {mode === "walk" && (
                      <div className="rounded-lg bg-amber-50 p-2 text-sm" aria-live="polite">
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
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500">Drag to look around. The minimap dots also teleport you.</p>
                      </div>
                    )}
                    {mode === "walk" && st.question && (
                      <fieldset className="rounded-lg border border-slate-200 p-2 text-sm">
                        <legend className="px-1 font-semibold text-slate-800">Quick check: {st.question.q}</legend>
                        {st.question.options.map((o, i) => (
                          <label key={o} className="flex items-center gap-2">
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
                  <div role="radiogroup" aria-label="Season" className="flex flex-col gap-1">
                    {SEASONS.map((s) => (
                      <button key={s.id} role="radio" aria-checked={season === s.id} onClick={() => chooseSeason(s.id)} className={`rounded-lg border px-3 py-2 text-left text-sm ${season === s.id ? "border-amber-500 bg-amber-50" : "border-slate-200 bg-white"}`}>
                        <strong>{s.label}</strong>
                        <span className="block text-xs text-slate-600">{s.text}</span>
                      </button>
                    ))}
                  </div>
                )}

                {mission === "egypt_evidence" && (
                  <div className="flex flex-col gap-2 text-sm">
                    <p className="text-slate-700">Sort each claim. Then explain one of them to Chirag.</p>
                    {SORT_CARDS.map((c) => (
                      <div key={c.id} className="rounded-lg border border-slate-200 bg-white p-2">
                        <p className="text-slate-800">{c.claim}</p>
                        <select
                          aria-label={`Category for: ${c.claim}`}
                          className="mt-1 rounded border border-slate-300 px-2 py-1 text-xs"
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
                    <button className="btn-primary self-start" onClick={() => setSortChecked(true)} disabled={Object.keys(sort).length < SORT_CARDS.length}>
                      Check my sorting
                    </button>
                  </div>
                )}

                {lesson && (
                  <>
                    <h2 className="text-sm font-semibold text-slate-800">What we know here</h2>
                    <FactCards lesson={lesson} ids={factIds} />
                    <SourcesPanel lesson={lesson} />
                  </>
                )}
              </section>
            </div>
            <div className="pointer-events-auto w-full lg:max-h-full lg:w-[380px] lg:overflow-y-auto">
              <GuideCompanion
                intro={guide.explored ? "You have explored the key places. Now explain what you found." : "Explore the highlighted places first, then explain what you discovered."}
                question={lm?.prompt}
                value={guide.explanation}
                onChange={guide.setExplanation}
                onSubmit={(t) => void guide.submit(t)}
                busy={guide.status === "loading"}
                feedback={guide.feedback}
                error={guide.error}
              />
              {guide.feedback && !guide.explored && <p className="panel mt-2 text-xs text-slate-600">Visit every place in the checklist to complete this mission.</p>}
              {guide.explored && guide.feedback?.understanding === "not_yet" && !guide.completed && (
                <button className="btn-secondary mt-2" onClick={() => void guide.finishAnyway()}>Finish mission anyway</button>
              )}
              {guide.completed && (
                <div className="panel mt-2 text-sm" role="status">
                  <p className="flex items-center gap-2 font-semibold text-emerald-700">
                    <CheckCircle2 size={16} aria-hidden /> Mission complete
                  </p>
                  <p className="text-slate-700">Explanation: {guide.feedback ? UNDERSTANDING_TEXT[guide.feedback.understanding] : "not reviewed"}</p>
                  <p className="text-xs text-slate-500">{guide.completed.saved ? "Verified and saved on the server." : "Saved on this device only."}</p>
                  {MISSIONS.indexOf(mission) < MISSIONS.length - 1 && (
                    <button className="btn-primary mt-2" onClick={() => setMission(MISSIONS[MISSIONS.indexOf(mission) + 1])}>
                      Next mission <ArrowRight size={14} aria-hidden />
                    </button>
                  )}
                  <button className="btn-ghost mt-2" onClick={guide.reset}>
                    <RefreshCw size={14} aria-hidden /> Keep exploring
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PlatformLayout>
  );
}
