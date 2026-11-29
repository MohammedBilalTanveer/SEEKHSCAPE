import { Box, Clock, Footprints, Map as MapIcon } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ExplorationCanvas } from "../components/exploration/ExplorationCanvas";
import { ExplorationHUD } from "../components/exploration/ExplorationHUD";
import { ArtefactViewer, Companion, InspectContent, MissionRail } from "../components/exploration/panels";
import { hasWebGL } from "../components/lab/LabCanvas";
import { FactCards, SceneFailed } from "../components/learning/LessonKit";
import { WorldShell } from "../components/world/WorldShell";
import { useExploration } from "../features/exploration/explorationStore";
import type { WorldInteractable } from "../features/exploration/types";
import { useExplorerMission } from "../features/exploration/useExplorerMission";
import { useWorldActions } from "../features/conversation/worldActions";
import { SANCHI_PHASES, SITE_TIMELINE, SITES, type DholaviraSeason, type SanchiPhase, type SiteId } from "../features/history/india/sites";
import { PERIODS, TIMELINE_SOURCE } from "../features/history/india/timeline";
import { chiragSays } from "../features/voice/voiceSession";
import { DHOLAVIRA_WALK_SPOTS, DHOLAVIRA_WORLD, DholaviraWalkScene, SANCHI_WALK_SPOTS, SANCHI_WORLD, SanchiWalkScene } from "../worlds/IndiaSiteWorlds";
import { Artefact, DrainSection, MOHENJO, MOHENJO_SPOTS, MohenjoScene } from "../worlds/MohenjoDaroWorld";

// The earlier overhead models stay available as the optional plan / overview reference.
const IndusScene = lazy(() => import("../components/history/IndusScene").then((m) => ({ default: m.IndusScene })));
const DholaviraOverview = lazy(() => import("../components/history/SiteScenes").then((m) => ({ default: m.DholaviraScene })));
const SanchiOverview = lazy(() => import("../components/history/SiteScenes").then((m) => ({ default: m.SanchiScene })));

/** Multi-track timeline: one row per site, so different places are never collapsed into one story. */
function SiteTimeline({ site }: { site: SiteId }) {
  const min = -2800;
  const max = 200;
  const pct = (y: number) => ((y - min) / (max - min)) * 100;
  const fmt = (y: number) => (y < 0 ? `${-y} BCE` : `${y} CE`);
  return (
    <details className="card-paper text-xs">
      <summary className="cursor-pointer font-semibold text-slate-900">
        <Clock size={12} className="mr-1 inline" aria-hidden /> Three sites, three timelines (approximate)
      </summary>
      {SITES.map((s) => (
        <div key={s.id} className={`mb-1 mt-1 ${s.id === site ? "" : "opacity-60"}`}>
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
  );
}

const WORLDS = {
  "mohenjo-daro": { def: MOHENJO, spots: MOHENJO_SPOTS, fog: ["#e9d8ba", 60, 330] as [string, number, number], far: 900, beacon: 16 },
  dholavira: { def: DHOLAVIRA_WORLD, spots: DHOLAVIRA_WALK_SPOTS, fog: ["#e6d9c2", 180, 1100] as [string, number, number], far: 2200, beacon: 40 },
  sanchi: { def: SANCHI_WORLD, spots: SANCHI_WALK_SPOTS, fog: ["#dfe0d6", 90, 420] as [string, number, number], far: 900, beacon: 18 },
};

const OBJECT_NOTE: Record<string, string> = {
  seal: "Shown about four times life size. The animal is a generic motif: real Indus signs are not imitated.",
  weights: "Shown enlarged. Cubical chert weights; sizes here are illustrative.",
  beads: "Shown enlarged. Carnelian beads; this string is illustrative.",
  pottery: "A generic jar. Painted decoration is not reproduced.",
};

function Site({ site, switcher }: { site: SiteId; switcher: JSX.Element }) {
  const info = SITES.find((s) => s.id === site)!;
  const w = WORLDS[site];
  const [view, setView] = useState<"walk" | "plan">("walk");
  const [lifted, setLifted] = useState(false);
  const [season, setSeason] = useState<DholaviraSeason>("dry");
  const [phase, setPhase] = useState<SanchiPhase>("satavahana");
  const [webgl] = useState(hasWebGL);
  const label = useCallback(
    (id: string) => {
      if (id === "season:monsoon") return "See the city in the monsoon";
      if (id === "season:dry") return "See the city in the dry season";
      if (id.startsWith("phase:")) return `View the phase: ${SANCHI_PHASES.find((p) => `phase:${p.id}` === id)?.label ?? id}`;
      return w.spots.find((s) => s.id === id)?.title ?? id;
    },
    [w],
  );
  const observed = useMemo(() => (site === "dholavira" ? { season } : site === "sanchi" ? { phase } : { drain_covers_lifted: lifted }), [site, season, phase, lifted]);
  const m = useExplorerMission({ lessonId: info.lessonId, subjectId: "history", topicId: "india", worldId: site, label, observed });

  const interactables = useMemo<WorldInteractable[]>(
    () =>
      w.spots.map((s) => ({
        id: s.id,
        title: s.title,
        type: s.type ?? "inspect",
        prompt: s.id === "drain" && lifted ? "Put the drain covers back" : s.prompt,
        pos: s.pos,
        range: s.range,
        through: s.through,
        onInteract: () => {
          if (s.id === "drain") {
            const next = !lifted;
            setLifted(next);
            if (!next) return useExploration.getState().say("The covers are back in place.");
          }
          m.inspect(s.id, s.title, s.facts[0]);
        },
      })),
    [w, lifted, m.inspect], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const chooseSeason = (s: DholaviraSeason) => {
    setSeason(s);
    m.visit(`season:${s}`);
    chiragSays(s === "monsoon" ? "Monsoon: the streams flow, the dams divert water, and the reservoirs fill." : "Dry season: the streams are dry. The city relies on the water stored in its reservoirs.");
  };
  const choosePhase = (p: SanchiPhase) => {
    setPhase(p);
    m.visit(`phase:${p}`);
    const ph = SANCHI_PHASES.find((x) => x.id === p)!;
    chiragSays(`${ph.label}, ${ph.period}. ${m.lesson?.facts.find((f) => f.id === ph.fact)?.text ?? ""}`);
  };

  // Voice commands this site really supports (validated again by the server against the catalogue).
  useWorldActions({
    controls:
      site === "mohenjo-daro"
        ? {
            "mohenjo.drain_covers": (v) => {
              const want = v === "lift";
              if (want === lifted) return want ? "The drain covers are already lifted." : "The drain covers are already in place.";
              setLifted(want);
              if (!want) return "The covers are back in place.";
              m.inspect("drain", "Covered street drain", "drains");
              return "";
            },
          }
        : site === "dholavira"
          ? { "dholavira.season": (v) => (chooseSeason(v === "monsoon" ? "monsoon" : "dry"), "") }
          : { "sanchi.phase": (v) => (choosePhase((["ashoka", "shunga", "satavahana"].includes(v ?? "") ? v : "satavahana") as SanchiPhase), "") },
    explainFocus: m.explainFocus,
    showHint: m.showHint,
  });

  const target = w.spots.find((s) => s.id === m.missing[0]);
  const objective = target ? { pos: target.pos, label: target.title } : null;
  const select = (id: string) => {
    const s = w.spots.find((x) => x.id === id);
    if (s) m.inspect(id, s.title, s.facts[0]);
  };

  const fallback = (
    <div className="absolute inset-0 overflow-y-auto p-6 pb-40 pt-28">
      <SceneFailedList spots={w.spots} visited={m.visited} onSelect={select} />
    </div>
  );
  const scene = !webgl ? (
    fallback
  ) : view === "walk" ? (
    <ExplorationCanvas def={w.def} interactables={interactables} fallback={fallback} fog={w.fog} far={w.far} background={w.fog[0]} objective={objective?.pos ?? null} beaconHeight={w.beacon}>
      {site === "mohenjo-daro" ? <MohenjoScene lifted={lifted} /> : site === "dholavira" ? <DholaviraWalkScene season={season} /> : <SanchiWalkScene phase={phase} />}
    </ExplorationCanvas>
  ) : (
    <Suspense fallback={<p className="p-6 text-sm">Loading the overview model...</p>}>
      {site === "mohenjo-daro" ? <IndusScene selected={null} visited={m.visited} onSelect={select} covered={!lifted} plan /> : site === "dholavira" ? <DholaviraOverview selected={null} visited={m.visited} onSelect={select} season={season} /> : <SanchiOverview selected={null} visited={m.visited} onSelect={select} phase={phase} />}
    </Suspense>
  );

  const inspectPanel = (id: string) => {
    const s = w.spots.find((x) => x.id === id)!;
    return (
      <InspectContent m={m} facts={s.facts}>
        {id === "drain" && <DrainSection />}
        {OBJECT_NOTE[id] && (
          <ArtefactViewer note={OBJECT_NOTE[id]} distance={1.5}>
            <Artefact id={id} />
          </ArtefactViewer>
        )}
        {site === "dholavira" && (id === "reservoir" || id === "stream" || id === "dam") && seasonButtons}
        {site === "sanchi" && (id === "anda" || id === "torana-south") && phaseButtons}
      </InspectContent>
    );
  };

  const seasonButtons = (
    <div role="radiogroup" aria-label="Season" className="flex gap-1">
      {(["monsoon", "dry"] as DholaviraSeason[]).map((s) => (
        <button key={s} role="radio" aria-checked={season === s} className={`chip ${season === s ? "chip-on" : "chip-off"}`} onClick={() => chooseSeason(s)}>
          {s === "monsoon" ? "Monsoon" : "Dry season"}
        </button>
      ))}
    </div>
  );
  const phaseButtons = (
    <div role="radiogroup" aria-label="Building phase" className="flex flex-wrap gap-1">
      {SANCHI_PHASES.map((p) => (
        <button key={p.id} role="radio" aria-checked={phase === p.id} className={`chip ${phase === p.id ? "chip-on" : "chip-off"}`} onClick={() => choosePhase(p.id)} title={p.period}>
          {p.label}
        </button>
      ))}
    </div>
  );
  const toolbar = (
    <>
      {site === "dholavira" && seasonButtons}
      {site === "sanchi" && phaseButtons}
      <button className={`chip ${view === "plan" ? "chip-on" : "chip-off"}`} aria-pressed={view === "plan"} onClick={() => setView(view === "walk" ? "plan" : "walk")}>
        {view === "walk" ? <MapIcon size={14} aria-hidden /> : <Footprints size={14} aria-hidden />} {view === "walk" ? (site === "mohenjo-daro" ? "Plan view" : "Overview model") : "Back to walking"}
      </button>
    </>
  );

  return (
    <WorldShell
      world={site}
      kicker={`Indian History · ${info.region}`}
      title={info.label}
      backTo={{ to: "/history", label: "History" }}
      missions={m.missions}
      activeMission={m.lm?.id}
      onMission={m.setMission}
      progress={m.progress}
      objective={m.objective}
      toolbar={toolbar}
      topExtra={switcher}
      offline={m.offline}
      scene={scene}
      hud={view === "walk" && webgl ? <ExplorationHUD def={w.def} interactables={interactables} inspect={inspectPanel} objective={objective} visited={m.visited} /> : undefined}
      companionSignal={m.guide.feedback}
      rail={
        <MissionRail m={m}>
          {site === "sanchi" && <p className="text-xs text-ink-400">Each phase keeps the earlier work: Ashoka&apos;s brick stupa lies inside the later stone casing.</p>}
          {m.lesson && (
            <details className="card-paper text-sm">
              <summary className="cursor-pointer text-xs font-semibold text-slate-900">
                <Box size={12} className="mr-1 inline" aria-hidden /> About this reconstruction
              </summary>
              <FactCards lesson={m.lesson} ids={site === "mohenjo-daro" ? ["dates", "model"] : site === "dholavira" ? ["setting", "dates", "model"] : ["model"]} />
            </details>
          )}
          <SiteTimeline site={site} />
        </MissionRail>
      }
      companion={<Companion m={m} intro={`Walk through ${info.label} and look closely. When you inspect something, I will ask you about it.`} />}
    />
  );
}

/** Accessible alternative when WebGL is missing: the same objects, facts and missions as a list. */
function SceneFailedList({ spots, visited, onSelect }: { spots: { id: string; title: string; prompt: string }[]; visited: Set<string>; onSelect: (id: string) => void }) {
  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 h-20">
        <SceneFailed />
      </div>
      <ul className="grid gap-2">
        {spots.map((s) => (
          <li key={s.id}>
            <button className="btn-shell w-full justify-start" onClick={() => onSelect(s.id)}>
              {visited.has(s.id) ? "✓ " : ""}
              {s.prompt}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function IndiaHistoryPage() {
  const [params, setParams] = useSearchParams();
  const site = (SITES.find((s) => s.id === params.get("site"))?.id ?? "mohenjo-daro") as SiteId;
  useEffect(() => useExploration.getState().inspect(null), [site]);
  const switcher = (
    <div role="tablist" aria-label="Choose a site" className="flex gap-1">
      {SITES.map((s) => (
        <button key={s.id} role="tab" aria-selected={s.id === site} className={`chip whitespace-nowrap ${s.id === site ? "chip-on" : "chip-off"}`} onClick={() => setParams({ site: s.id })}>
          {s.label}
        </button>
      ))}
    </div>
  );
  return <Site key={site} site={site} switcher={switcher} />;
}
