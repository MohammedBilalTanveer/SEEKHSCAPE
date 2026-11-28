import { ArrowRight, CheckCircle2, Clock, Map as MapIcon, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GuideCompanion } from "../components/companion/GuideCompanion";
import { INDUS_SPOTS, IndusScene } from "../components/history/IndusScene";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { FactCards, SceneFailed, SourcesPanel, useGuideMission, useLesson, VisitChecklist } from "../components/learning/LessonKit";
import { UNDERSTANDING_TEXT } from "../components/mission/Screens";
import { PlatformLayout } from "../components/platform/PlatformLayout";
import { PERIODS, TIMELINE_SOURCE } from "../features/history/india/timeline";
import { speak } from "../features/voice/speech";

function Timeline() {
  return (
    <section className="panel" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="flex items-center gap-1 text-sm font-semibold text-slate-800">
        <Clock size={14} aria-hidden /> Timeline of Indian history (approximate dates)
      </h2>
      <ol className="mt-2 space-y-1 border-l-2 border-amber-300 pl-3 text-xs">
        {PERIODS.map((p) => (
          <li key={p.id} className={p.status === "available" ? "font-semibold text-slate-900" : "text-slate-500"}>
            <span className="text-amber-700">{p.dates}</span> · {p.title}
            {p.status === "available" ? " · exploring now" : " · coming next"}
            <span className="block font-normal text-slate-500">{p.summary}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[11px] text-slate-500">
        Dates vary by source. Source: <a className="text-blue-700 hover:underline" href={TIMELINE_SOURCE.url} target="_blank" rel="noreferrer">{TIMELINE_SOURCE.title}</a> ({TIMELINE_SOURCE.publisher}).
      </p>
    </section>
  );
}

export default function IndiaHistoryPage() {
  const { lesson, error, retry } = useLesson("history-india-indus");
  const [missionIdx, setMissionIdx] = useState(0);
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [covered, setCovered] = useState(true);
  const [plan, setPlan] = useState(false);
  const [webgl] = useState(hasWebGL);
  const lm = lesson?.missions[missionIdx];
  const guide = useGuideMission(lm?.id ?? "indus_plan", lm?.required_visits ?? [], visited);

  useEffect(() => {
    if (lm) speak(`${lm.title}. ${lm.objective} ${lm.prompt}`);
  }, [lm]);

  const select = (id: string) => {
    setSelected(id);
    setPlan(false);
    setVisited((v) => new Set(v).add(id));
    const spot = INDUS_SPOTS.find((s) => s.id === id)!;
    const fact = lesson?.facts.find((f) => f.id === spot.facts[0]);
    if (fact) speak(`${spot.label}. ${fact.text}`);
  };
  const items = useMemo(() => (lm?.required_visits ?? []).map((id) => ({ id, label: INDUS_SPOTS.find((s) => s.id === id)?.label ?? id })), [lm]);
  const spot = INDUS_SPOTS.find((s) => s.id === selected);

  return (
    <PlatformLayout title="Indian History: Indus Valley" fill>
      <div className="flex h-full flex-col">
        <nav aria-label="Indus missions" className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white/80 px-3 py-1.5">
          <Link to="/history" className="mr-2 text-xs font-semibold text-slate-500 hover:underline">History</Link>
          {(lesson?.missions ?? []).map((m, i) => (
            <button key={m.id} onClick={() => setMissionIdx(i)} aria-current={i === missionIdx ? "step" : undefined} className={`rounded-full px-3 py-1 text-xs font-semibold ${i === missionIdx ? "bg-amber-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
              {i + 1}. {m.title}
            </button>
          ))}
        </nav>
        <div className="relative flex-1 overflow-y-auto lg:overflow-hidden">
          <div className="relative h-[50vh] w-full lg:absolute lg:inset-0 lg:h-auto">
            {webgl ? (
              <SceneErrorBoundary fallback={<SceneFailed />}>
                <IndusScene selected={selected} visited={visited} onSelect={select} covered={covered} plan={plan} />
              </SceneErrorBoundary>
            ) : (
              <div className="grid h-full place-items-center bg-amber-50 p-4 text-sm text-slate-600">3D view unavailable. Use the place list and fact cards: the missions still work.</div>
            )}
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
                      <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">Indus Valley · {lesson!.grades}</p>
                      <h1 className="text-xl font-bold text-slate-900">{lm.title}</h1>
                      <p className="text-sm text-slate-600">{lm.objective}</p>
                    </div>
                    <VisitChecklist items={items} visited={visited} />
                    <div className="flex flex-wrap gap-1">
                      {INDUS_SPOTS.map((s) => (
                        <button key={s.id} className={`rounded-full px-2 py-1 text-xs font-semibold ${selected === s.id ? "bg-amber-500 text-white" : visited.has(s.id) ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`} onClick={() => select(s.id)}>
                          {s.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-secondary" aria-pressed={plan} onClick={() => setPlan(!plan)}>
                        <MapIcon size={14} aria-hidden /> {plan ? "3D view" : "Plan view (like an excavation map)"}
                      </button>
                      <button className="btn-secondary" aria-pressed={!covered} onClick={() => setCovered(!covered)}>
                        {covered ? "Lift drain covers" : "Replace drain covers"}
                      </button>
                    </div>
                  </>
                )}
                {lesson && (
                  <>
                    <h2 className="text-sm font-semibold text-slate-800">{spot ? spot.label : "About this reconstruction"}</h2>
                    <FactCards lesson={lesson} ids={spot ? spot.facts : ["dates", "sites", "model"]} />
                    {spot?.id === "seal" && <p className="text-[11px] text-slate-500">The seal's animal and sign marks here are illustrative, not copies of real Indus signs.</p>}
                    <SourcesPanel lesson={lesson} />
                  </>
                )}
              </section>
              <Timeline />
            </div>
            <div className="pointer-events-auto w-full lg:max-h-full lg:w-[380px] lg:overflow-y-auto">
              <GuideCompanion
                intro={guide.explored ? "You have seen the key evidence. Explain what it tells us." : "Explore the highlighted places and artefacts, then explain what they tell historians."}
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
