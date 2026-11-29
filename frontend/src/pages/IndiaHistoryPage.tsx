import { Clock, Map as MapIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { INDUS_SPOTS, IndusScene } from "../components/history/IndusScene";
import { DHOLAVIRA_SPOTS, DholaviraScene, SANCHI_SPOTS, SanchiScene } from "../components/history/SiteScenes";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { FactCards, SceneFailed, SourcesPanel, useGuideMission, useLesson, VisitChecklist } from "../components/learning/LessonKit";
import { ChiragDrawerContent, useCompanionLoop, VoiceDock } from "../components/world/CompanionKit";
import { MissionOutcome } from "../components/world/MissionOutcome";
import { WorldShell } from "../components/world/WorldShell";
import { SANCHI_PHASES, SITE_TIMELINE, SITES, type DholaviraSeason, type SanchiPhase, type SiteId } from "../features/history/india/sites";
import { PERIODS, TIMELINE_SOURCE } from "../features/history/india/timeline";
import { speak } from "../features/voice/speech";

/** Multi-track timeline: one row per site, so different places are never collapsed into one story. */
function SiteTimeline({ site }: { site: SiteId }) {
  const min = -2800;
  const max = 200;
  const pct = (y: number) => ((y - min) / (max - min)) * 100;
  const fmt = (y: number) => (y < 0 ? `${-y} BCE` : `${y} CE`);
  return (
    <div className="card-paper text-xs">
      <p className="mb-1 flex items-center gap-1 font-semibold text-slate-900">
        <Clock size={12} aria-hidden /> Three sites, three timelines (approximate)
      </p>
      {SITES.map((s) => (
        <div key={s.id} className={`mb-1 ${s.id === site ? "" : "opacity-60"}`}>
          <p className="text-[10px] font-semibold text-slate-700">{s.label}</p>
          <div className="relative h-2.5 rounded bg-slate-200" role="img" aria-label={SITE_TIMELINE.filter((t) => t.site === s.id).map((t) => `${t.label}: c. ${fmt(t.from)} to ${fmt(t.to)}`).join("; ")}>
            {SITE_TIMELINE.filter((t) => t.site === s.id).map((t) => (
              <div
                key={t.label}
                title={`${t.label}: c. ${fmt(t.from)} - ${fmt(t.to)}`}
                className={`absolute h-2.5 rounded ${t.debated ? "bg-[repeating-linear-gradient(45deg,#b45309_0,#b45309_3px,#fde68a_3px,#fde68a_6px)]" : "bg-amber-700"}`}
                style={{ left: `${pct(t.from)}%`, width: `${Math.max(1.2, pct(t.to) - pct(t.from))}%` }}
              />
            ))}
          </div>
        </div>
      ))}
      <div className="flex justify-between text-[9px] text-slate-500">
        <span>2800 BCE</span>
        <span>1 CE</span>
      </div>
      <p className="mt-1 text-[10px] text-slate-500">Striped = dates debated. Sanchi is about two thousand years later than the Harappan cities.</p>
      <details className="mt-1">
        <summary className="cursor-pointer text-[10px] font-semibold text-slate-700">Wider timeline of Indian history</summary>
        <ol className="mt-1 space-y-0.5 border-l-2 border-amber-300 pl-2 text-[10px]">
          {PERIODS.map((p) => (
            <li key={p.id} className="text-slate-700">
              <span className="text-amber-700">{p.dates}</span> · {p.title}
            </li>
          ))}
        </ol>
        <p className="mt-1 text-[10px] text-slate-500">
          Dates vary by source: <a className="text-blue-700 hover:underline" href={TIMELINE_SOURCE.url} target="_blank" rel="noreferrer">{TIMELINE_SOURCE.title}</a> ({TIMELINE_SOURCE.publisher}).
        </p>
      </details>
    </div>
  );
}

const SPOTS: Record<SiteId, { id: string; label: string; facts: string[] }[]> = { "mohenjo-daro": INDUS_SPOTS, dholavira: DHOLAVIRA_SPOTS, sanchi: SANCHI_SPOTS };

export default function IndiaHistoryPage() {
  const [params, setParams] = useSearchParams();
  const site = (SITES.find((s) => s.id === params.get("site"))?.id ?? "mohenjo-daro") as SiteId;
  const siteInfo = SITES.find((s) => s.id === site)!;
  const { lesson, error, retry } = useLesson(siteInfo.lessonId);
  const [missionIdx, setMissionIdx] = useState(0);
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [covered, setCovered] = useState(true);
  const [plan, setPlan] = useState(false);
  const [season, setSeason] = useState<DholaviraSeason>("monsoon");
  const [phase, setPhase] = useState<SanchiPhase>("satavahana");
  const [webgl] = useState(hasWebGL);
  const lm = lesson?.missions[missionIdx];
  const guide = useGuideMission(lm?.id ?? "indus_plan", lm?.required_visits ?? [], visited, {}, lm?.allowed_visits ?? []);
  const loop = useCompanionLoop(lm?.id ?? "", guide.feedback);

  useEffect(() => {
    setMissionIdx(0);
    setSelected(null);
    setPlan(false);
  }, [site]);
  useEffect(() => {
    if (lm) speak(`${siteInfo.label}. ${lm.title}. ${lm.objective} ${lm.prompt}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lm]);

  const visit = (id: string) => setVisited((v) => (v.has(id) ? v : new Set(v).add(id)));
  const select = (id: string) => {
    setSelected(id);
    setPlan(false);
    visit(id);
    const spot = SPOTS[site].find((s) => s.id === id);
    const fact = spot && lesson?.facts.find((f) => f.id === spot.facts[0]);
    if (spot && fact) speak(`${spot.label}. ${fact.text}`);
  };
  const chooseSeason = (s: DholaviraSeason) => {
    setSeason(s);
    visit(`season:${s}`);
    speak(s === "monsoon" ? "Monsoon: the streams flow, the dams divert water, and the reservoirs fill." : "Dry season: the streams are dry. The city relies on the water stored in its reservoirs.");
  };
  const choosePhase = (p: SanchiPhase) => {
    setPhase(p);
    visit(`phase:${p}`);
    const ph = SANCHI_PHASES.find((x) => x.id === p)!;
    const fact = lesson?.facts.find((f) => f.id === ph.fact);
    speak(`${ph.label}, ${ph.period}. ${fact?.text ?? ""}`);
  };

  const labelOf = (id: string) => {
    if (id.startsWith("season:")) return id === "season:monsoon" ? "See the monsoon" : "See the dry season";
    if (id.startsWith("phase:")) return SANCHI_PHASES.find((p) => `phase:${p.id}` === id)?.label ?? id;
    return SPOTS[site].find((s) => s.id === id)?.label ?? id;
  };
  const items = useMemo(() => (lm?.required_visits ?? []).map((id) => ({ id, label: labelOf(id) })), [lm, site]); // eslint-disable-line react-hooks/exhaustive-deps
  const spot = SPOTS[site].find((s) => s.id === selected);
  const factIds = spot ? spot.facts : site === "sanchi" ? [SANCHI_PHASES.find((p) => p.id === phase)!.fact, "model"] : site === "dholavira" ? ["setting", "stone", "model"] : ["dates", "sites", "model"];

  let scene: JSX.Element;
  if (!webgl) scene = <div className="grid h-full place-items-center bg-amber-50 p-4 text-sm text-slate-600">3D view unavailable. Use the place list and fact cards: the missions still work.</div>;
  else if (site === "dholavira") scene = <DholaviraScene selected={selected} visited={visited} onSelect={select} season={season} />;
  else if (site === "sanchi") scene = <SanchiScene selected={selected} visited={visited} onSelect={select} phase={phase} />;
  else scene = <IndusScene selected={selected} visited={visited} onSelect={select} covered={covered} plan={plan} />;

  const toolbar =
    site === "mohenjo-daro" ? (
      <>
        <button className={`chip ${plan ? "chip-on" : "chip-off"}`} aria-pressed={plan} onClick={() => setPlan(!plan)}>
          <MapIcon size={14} aria-hidden /> Plan view
        </button>
        <button className={`chip ${!covered ? "chip-on" : "chip-off"}`} aria-pressed={!covered} onClick={() => setCovered(!covered)}>
          {covered ? "Lift drain covers" : "Replace drain covers"}
        </button>
      </>
    ) : site === "dholavira" ? (
      <div role="radiogroup" aria-label="Season" className="flex gap-1">
        {(["monsoon", "dry"] as DholaviraSeason[]).map((s) => (
          <button key={s} role="radio" aria-checked={season === s} className={`chip ${season === s ? "chip-on" : "chip-off"}`} onClick={() => chooseSeason(s)}>
            {s === "monsoon" ? "Monsoon" : "Dry season"}
          </button>
        ))}
      </div>
    ) : (
      <div role="radiogroup" aria-label="Building phase" className="flex gap-1">
        {SANCHI_PHASES.map((p) => (
          <button key={p.id} role="radio" aria-checked={phase === p.id} className={`chip ${phase === p.id ? "chip-on" : "chip-off"}`} onClick={() => choosePhase(p.id)} title={p.period}>
            {p.label}
          </button>
        ))}
      </div>
    );

  const rail = (
    <>
      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error} <button className="underline" onClick={retry}>Retry</button>
        </p>
      )}
      {!lesson && !error && <p className="animate-pulse text-sm text-ink-400">Loading lesson...</p>}
      <p className="text-xs text-ink-400">
        {siteInfo.region} · built mainly in {siteInfo.material}
      </p>
      {lm && (
        <>
          <div>
            <h2 className="font-display text-lg text-warm">{lm.title}</h2>
            <p className="text-sm text-ink-400">{lm.objective}</p>
          </div>
          <div className="card-paper">
            <VisitChecklist items={items} visited={visited} />
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-1">
        {SPOTS[site].map((s) => (
          <button key={s.id} className={`chip ${selected === s.id ? "chip-on" : "chip-off"}`} onClick={() => select(s.id)}>
            {visited.has(s.id) ? "✓ " : ""}
            {s.label}
          </button>
        ))}
      </div>
      {site === "sanchi" && (
        <div className="card-paper text-xs text-slate-700">
          <p className="font-semibold text-slate-900">{SANCHI_PHASES.find((p) => p.id === phase)!.label}</p>
          <p>{SANCHI_PHASES.find((p) => p.id === phase)!.period}</p>
          <p className="mt-1 text-[10px] text-slate-500">Each phase keeps the earlier work: Ashoka's brick stupa lies inside the later stone casing.</p>
        </div>
      )}
      {lesson && (
        <>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-400">{spot ? spot.label : "About this site"}</h3>
          <FactCards lesson={lesson} ids={factIds} />
          {spot?.id === "seal" && <p className="text-[11px] text-ink-400">The seal's animal and sign marks here are illustrative, not copies of real Indus signs.</p>}
          <SourcesPanel lesson={lesson} />
        </>
      )}
      <SiteTimeline site={site} />
    </>
  );

  const siteSwitcher = (
    <div role="tablist" aria-label="Choose a site" className="flex flex-wrap gap-1">
      {SITES.map((s) => (
        <button key={s.id} role="tab" aria-selected={s.id === site} className={`chip ${s.id === site ? "chip-on" : "chip-off"}`} onClick={() => setParams({ site: s.id })}>
          {s.label}
        </button>
      ))}
    </div>
  );

  return (
    <WorldShell
      world={site}
      kicker={`Indian History · ${lesson?.grades ?? "Classes 6-8"}`}
      title={siteInfo.label}
      backTo={{ to: "/history", label: "History" }}
      missions={(lesson?.missions ?? []).map((m) => ({ id: m.id, label: m.title }))}
      activeMission={lm?.id}
      onMission={(id) => setMissionIdx(lesson!.missions.findIndex((m) => m.id === id))}
      progress={lm ? { done: lm.required_visits.filter((v) => visited.has(v)).length, total: lm.required_visits.length } : undefined}
      toolbar={toolbar}
      topExtra={siteSwitcher}
      scene={
        <SceneErrorBoundary key={site} fallback={<SceneFailed />}>
          {scene}
        </SceneErrorBoundary>
      }
      rail={rail}
      companion={
        <ChiragDrawerContent
          intro={guide.explored ? "You have seen the key evidence. Explain what it tells us in the voice dock." : `Explore ${siteInfo.label}: visit the places in the checklist, then explain what they tell historians.`}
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
      dock={<VoiceDock question={loop.followUp ?? lm?.prompt} value={guide.explanation} onChange={guide.setExplanation} onSubmit={(t) => void guide.submit(t)} busy={guide.status === "loading"} focusToken={loop.focusToken} />}
    />
  );
}
