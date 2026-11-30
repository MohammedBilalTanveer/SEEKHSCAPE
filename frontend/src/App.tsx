/**
 * The science laboratory: a walkable room with the electricity bench (deterministic circuit engine, three missions)
 * and the Physics, Chemistry and Biology stations. Electricity keeps its own store and tutor; stations are guide missions.
 */
import { Crosshair, Flag, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { companionLine, ElectricityFeedback } from "./components/feedback/CompanionPanel";
import { ExplorationCanvas } from "./components/exploration/ExplorationCanvas";
import { ExplorationHUD } from "./components/exploration/ExplorationHUD";
import { Companion, InspectContent, MissionRail } from "./components/exploration/panels";
import { hasWebGL } from "./components/lab/LabCanvas";
import { FactCards } from "./components/learning/LessonKit";
import { CircuitDiagram } from "./components/mission/CircuitDiagram";
import { MissionPanel } from "./components/mission/MissionPanel";
import { MissionComplete } from "./components/mission/Screens";
import { ChiragPanel } from "./components/world/CompanionKit";
import { WorldShell } from "./components/world/WorldShell";
import { isExperimentSuccess } from "./features/circuit/circuitEngine";
import { TERMINAL_IDS, TERMINAL_LABELS } from "./features/circuit/circuitTypes";
import { COMPONENT_POSITIONS, terminalWorldPosition } from "./features/circuit/layout";
import { useExploration } from "./features/exploration/explorationStore";
import type { WorldInteractable } from "./features/exploration/types";
import { useExplorerMission } from "./features/exploration/useExplorerMission";
import { heldPart, KIT, KIT_LABEL, kitReady, SHELF_POS, terminalReady, useLab } from "./features/lab/labStore";
import { CELL_PARTS, period, phaseAt } from "./features/lab/simulations";
import { missionGuidance } from "./features/missions/guidance";
import { chiragSays, useVoice } from "./features/voice/voiceSession";
import { useWorldActions } from "./features/conversation/worldActions";
import { explainInspected } from "./features/worldActions/common";
import { closeLabPanel, describeLab, labControls } from "./features/worldActions/labActions";
import { clearLabHistory, startLabHistory } from "./features/worldActions/labHistory";
import { canComplete, useExperimentStore } from "./store/experimentStore";
import { LAB, LabScene, STATION_POS } from "./worlds/LabWorld";

const STATION_MISSION = { physics: "lab_pendulum", chemistry: "lab_states", biology: "lab_cell" } as const;
/** What "explain this" says at the stations. */
const STATION_SPOTS = [
  { id: "physics", title: "The pendulum station", facts: [] },
  { id: "chemistry", title: "The particle chamber", facts: [] },
  ...CELL_PARTS.map((p) => ({ id: p.id, title: p.label, facts: [] })),
];
const STATE_LABEL = { solid: "Solid (ice)", liquid: "Liquid (water)", gas: "Gas (steam)" } as const;

const VISIT_LABEL: Record<string, string> = {
  "pendulum:length": "Change the pendulum's length",
  "pendulum:mass": "Change the bob's mass",
  "pendulum:record": "Record a reading",
  "state:solid": "Watch the solid",
  "state:liquid": "Watch the liquid",
  "state:gas": "Watch the gas",
  ...Object.fromEntries(CELL_PARTS.map((p) => [p.id, `Inspect: ${p.label}`])),
};

function PendulumPanel({ visit }: { visit: (id: string) => void }) {
  const s = useLab();
  return (
    <div className="card-paper flex flex-col gap-2 text-sm">
      <p className="font-semibold">Pendulum</p>
      <label>
        String length: <strong>{s.length.toFixed(2)} m</strong>
        <input type="range" min={0.2} max={1} step={0.1} value={s.length} className="w-full" onChange={(e) => (s.setPendulum({ length: Number(e.target.value) }), visit("pendulum:length"))} />
      </label>
      <label>
        Bob mass: <strong>{Math.round(s.mass * 1000)} g</strong>
        <input type="range" min={0.1} max={0.5} step={0.1} value={s.mass} className="w-full" onChange={(e) => (s.setPendulum({ mass: Number(e.target.value) }), visit("pendulum:mass"))} />
      </label>
      <button
        className="btn-primary self-start"
        onClick={() => {
          s.record();
          visit("pendulum:record");
          useExploration.getState().say(`One full swing takes ${period(s.length).toFixed(2)} seconds.`);
        }}
      >
        Time one full swing
      </button>
      <table className="text-left text-xs">
        <caption className="sr-only">Pendulum readings</caption>
        <thead>
          <tr className="text-slate-600">
            <th>Length</th>
            <th>Mass</th>
            <th>One swing</th>
          </tr>
        </thead>
        <tbody>
          {s.readings.length === 0 && (
            <tr>
              <td colSpan={3} className="text-slate-600">No readings yet. Change one thing at a time.</td>
            </tr>
          )}
          {s.readings.map((r) => (
            <tr key={`${r.length}-${r.mass}`}>
              <td>{r.length.toFixed(2)} m</td>
              <td>{Math.round(r.mass * 1000)} g</td>
              <td>{r.seconds.toFixed(2)} s</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ParticlePanel({ visit }: { visit: (id: string) => void }) {
  const { celsius, setCelsius } = useLab();
  const phase = phaseAt(celsius);
  useEffect(() => {
    const t = setTimeout(() => visit(`state:${phase}`), 700);
    return () => clearTimeout(t);
  }, [phase, visit]);
  return (
    <div className="card-paper flex flex-col gap-2 text-sm">
      <p className="font-semibold">Particle chamber: {STATE_LABEL[phase]}</p>
      <label>
        Temperature: <strong>{celsius} °C</strong>
        <input type="range" min={-20} max={120} step={5} value={celsius} className="w-full" onChange={(e) => setCelsius(Number(e.target.value))} />
      </label>
      <p className="text-xs text-slate-600">
        {phase === "solid" ? "The particles vibrate about fixed places." : phase === "liquid" ? "The particles slide past each other but stay together." : "The particles move freely and fill the chamber."} Watch the chamber on the bench.
      </p>
    </div>
  );
}

function CellPanel({ current, onPick, visited }: { current: string; onPick: (id: string) => void; visited: Set<string> }) {
  const part = CELL_PARTS.find((p) => p.id === current);
  return (
    <div className="card-paper text-sm">
      {part && (
        <p>
          <strong>{part.label}:</strong> {part.job}.
        </p>
      )}
      <p className="mt-1 text-xs text-slate-600">The part is lifted out of the model. Pick another:</p>
      <div className="mt-1 flex flex-wrap gap-1">
        {CELL_PARTS.map((p) => (
          <button key={p.id} className={p.id === current ? "btn-primary px-2 py-1 text-xs" : "btn-secondary px-2 py-1 text-xs"} onClick={() => onPick(p.id)}>
            {visited.has(p.id) ? "✓ " : ""}
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [webgl] = useState(hasWebGL);
  const x = useExperimentStore();
  const lab = useLab();
  const station = params.get("station") as keyof typeof STATION_MISSION | null;
  const [lane, setLane] = useState<"electricity" | "stations">(station && STATION_MISSION[station] ? "stations" : "electricity");
  const label = useCallback((id: string) => VISIT_LABEL[id] ?? id, []);
  const mission = x.missions.find((m) => m.id === x.missionId);
  const success = isExperimentSuccess(x.circuit);
  const held = heldPart(lab.kit);
  const inspectingId = useExploration((s) => s.inspectingId);

  const { loadInitial, enterLab, beginExperiment } = x;
  useEffect(startLabHistory, []);
  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);
  useEffect(() => {
    if (x.loadStatus === "ready" && x.phase === "landing") enterLab();
  }, [x.loadStatus, x.phase, enterLab]);
  // A mission has just (re)started: put the kit where the mission needs it and brief the student in the world.
  useEffect(() => {
    if (x.phase !== "briefing" || !mission) return;
    useLab.getState().resetKit(mission.starting_circuit.wires.length > 0);
    clearLabHistory();
    if (useExploration.getState().mode === "explore") chiragSays(`Mission ${mission.order}: ${mission.title}. ${mission.intro_text}`);
    beginExperiment();
  }, [x.phase, mission, beginExperiment]);
  // Wires added from the keyboard list count as placing those parts (accessible route through the same mission).
  useEffect(() => {
    const kit = { ...useLab.getState().kit };
    let changed = false;
    for (const w of x.wires)
      for (const t of [w.from, w.to]) {
        const k = t.split(".")[0] as keyof typeof kit;
        if (kit[k] !== "placed") {
          kit[k] = "placed";
          changed = true;
        }
      }
    if (changed) useLab.setState({ kit });
  }, [x.wires]);
  useEffect(() => {
    if (x.experimentSolved && mission?.success_condition === "bulb_on_with_switch" && useExploration.getState().mode === "explore") chiragSays("The bulb is glowing! Now tell me why it works.");
  }, [x.experimentSolved, mission]);

  const guidance = mission ? missionGuidance(mission, x.circuit, x.pendingTerminal, x.experimentSolved) : null;
  const labObjective = !mission
    ? x.loadStatus === "error"
      ? "The lab content could not be loaded. Check the connection and try again."
      : "Loading the mission..."
    : held
      ? `Carry the ${KIT_LABEL[held]} to the bench and place it`
      : !kitReady(lab.kit)
        ? `Collect the ${KIT.filter((k) => lab.kit[k] === "available").map((k) => KIT_LABEL[k]).join(", ")} from the shelf`
        : x.demo
          ? "This is Chirag's demonstration. Reset the circuit and build it yourself."
          : guidance!.step;

  const reply = useMemo(() => (x.feedback ? { message: x.feedback.message, followUp: x.feedback.next_hint } : null), [x.feedback]);
  const m = useExplorerMission({
    lessonId: "science-lab-stations",
    subjectId: "science",
    topicId: "stations",
    worldId: "science-lab",
    initialMission: station ? STATION_MISSION[station] : undefined,
    label,
    observed: useMemo(() => ({ pendulum_length_m: lab.length, bob_mass_kg: lab.mass, chamber_celsius: lab.celsius }), [lab.length, lab.mass, lab.celsius]),
    muteIntro: lane === "electricity",
    voice:
      lane === "electricity"
        ? {
            context: {
              subjectId: "science",
              topicId: "electricity",
              worldId: "science-lab",
              missionId: x.missionId ?? "",
              currentObjective: labObjective,
              focusedObjectId: null,
              observedState: { bulb_on: x.circuit.bulbOn, switch_on: x.switchOn, status: x.circuit.status, placed: KIT.filter((k) => lab.kit[k] === "placed") },
            },
            question: companionLine(mission?.success_condition, x.experimentSolved && success, x.circuit.bulbOn),
            onSubmit: (t) => void x.submitExplanation(t),
            busy: x.tutorStatus === "loading",
            error: x.tutorStatus === "error" ? x.tutorError : null,
            reply,
          }
        : null,
  });

  const openStation = (k: keyof typeof STATION_MISSION, inspectId: string, title: string, quiet = false) => {
    setLane("stations");
    m.setMission(STATION_MISSION[k]);
    if (quiet) {
      // asked for by voice: the handler speaks the result, so the panel opens without a second line
      m.visit(inspectId);
      useExploration.getState().inspect(inspectId);
      if (webgl) useExploration.getState().setMode("explore");
    } else m.inspect(inspectId, title);
    if (k === "biology") useLab.getState().lift(inspectId);
  };
  // Voice commands for the bench and stations. The circuit engine, not the conversation, decides what happens.
  useWorldActions({
    conversationWorld: webgl ? null : "science-lab",
    controls: labControls({ bench: () => setLane("electricity"), openStation: (k, id, title) => openStation(k, id, title, true), visit: m.visit }),
    describe: describeLab,
    closePanel: closeLabPanel,
    explainFocus: () => explainInspected({ spots: STATION_SPOTS, lesson: m.lesson }, chiragSays, m.explainFocus),
    showHint: m.showHint,
  });

  useEffect(() => {
    if (!inspectingId) useLab.getState().lift(null);
  }, [inspectingId]);

  const say = useExploration.getState().say;
  const interactables = useMemo<WorldInteractable[]>(() => {
    const list: WorldInteractable[] = [];
    for (const k of KIT)
      list.push({
        id: `pick:${k}`,
        title: KIT_LABEL[k],
        type: "pickup",
        prompt: `Pick up the ${KIT_LABEL[k]}`,
        pos: [SHELF_POS[k][0], SHELF_POS[k][1] + 0.12, SHELF_POS[k][2]],
        range: 2.3,
        through: true,
        disabled: lab.kit[k] !== "available" || Boolean(held),
        onInteract: () => {
          setLane("electricity");
          if (lab.pickUp(k)) say(`You are holding the ${KIT_LABEL[k]}. Take it to the bench.`);
        },
      });
    list.push({ id: "putback", title: "Shelf", type: "activate", prompt: `Put the ${held ? KIT_LABEL[held] : "part"} back`, pos: [-7.2, 1.2, 2.0], range: 2, through: true, disabled: !held, onInteract: lab.putBack });
    if (held) {
      const p = COMPONENT_POSITIONS[held];
      list.push({ id: "place", title: "Bench", type: "activate", prompt: `Place the ${KIT_LABEL[held]}`, pos: [p[0], p[1] + 0.05, p[2]], range: 2.4, through: true, onInteract: () => void lab.place() });
    }
    const ready = kitReady(lab.kit);
    for (const t of TERMINAL_IDS)
      list.push({
        id: `t:${t}`,
        title: TERMINAL_LABELS[t],
        type: "activate",
        prompt: x.pendingTerminal === t ? `Cancel: ${TERMINAL_LABELS[t]}` : x.pendingTerminal ? `Connect the wire to: ${TERMINAL_LABELS[t]}` : `Start a wire at: ${TERMINAL_LABELS[t]}`,
        pos: terminalWorldPosition(t),
        range: 1.7,
        through: true,
        disabled: Boolean(held) || !terminalReady(lab.kit, t),
        onInteract: () => {
          setLane("electricity");
          x.clickTerminal(t);
          const n = useExperimentStore.getState();
          if (n.notice) say(n.notice);
          else if (n.pendingTerminal) say(`Wire started at ${TERMINAL_LABELS[t]}. Look at another terminal and press E.`);
        },
      });
    list.push({ id: "switch", title: "Knife switch", type: "activate", prompt: x.switchOn ? "Open the switch" : "Close the switch", pos: [0.02, 1.02, 0.2], range: 1.9, through: true, disabled: lab.kit.switch !== "placed" || Boolean(held), onInteract: x.toggleSwitch });
    list.push({
      id: "bench",
      title: "Electricity bench",
      type: "activate",
      prompt: "Work close up at the bench (mouse)",
      pos: [0, 0.92, -0.2],
      range: 2.3,
      through: true,
      disabled: !ready || Boolean(held),
      onInteract: () => (setLane("electricity"), useExploration.setState({ closeUp: true })),
    });
    list.push({ id: "physics", title: "Physics: pendulum", type: "measure", prompt: "Use the pendulum station", pos: STATION_POS.physics, range: 2.8, through: true, onInteract: () => openStation("physics", "physics", "The pendulum station") });
    list.push({ id: "chemistry", title: "Chemistry: particle chamber", type: "measure", prompt: "Use the particle chamber", pos: STATION_POS.chemistry, range: 2.6, through: true, onInteract: () => openStation("chemistry", "chemistry", "The particle chamber") });
    for (const p of CELL_PARTS)
      list.push({
        id: p.id,
        title: `Plant cell: ${p.label}`,
        type: "pickup",
        prompt: `Lift out: ${p.label}`,
        pos: [STATION_POS.biology[0] + p.pos[0], STATION_POS.biology[1] + p.pos[1], STATION_POS.biology[2] + p.pos[2]],
        range: 2.2,
        through: true,
        onInteract: () => openStation("biology", p.id, p.label),
      });
    list.push({ id: "workshop", title: "Circuit Workshop", type: "enter", prompt: "Open the Circuit Workshop (5 missions)", pos: STATION_POS.workshop, range: 2.4, through: true, onInteract: () => navigate("/science/circuit-workshop") });
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lab.kit, held, x.pendingTerminal, x.switchOn, x.missionId, m.inspect]);

  const target: { pos: [number, number, number]; label: string } | null =
    lane === "stations"
      ? m.lm && m.missing.length
        ? { pos: STATION_POS[m.lm.id === "lab_pendulum" ? "physics" : m.lm.id === "lab_states" ? "chemistry" : "biology"], label: m.lm.title }
        : null
      : held
        ? { pos: COMPONENT_POSITIONS[held], label: "Electricity bench" }
        : !kitReady(lab.kit)
          ? { pos: [-7.2, 1, 1.6], label: "Component shelf" }
          : null;
  // Keep a stable object so the compass does not restart every frame.
  const key = target ? target.label + target.pos.join() : "";
  const objective = useMemo(() => target, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const stationPanel = m.lm?.id === "lab_pendulum" ? <PendulumPanel visit={m.visit} /> : m.lm?.id === "lab_states" ? <ParticlePanel visit={m.visit} /> : null;
  const inspect = (id: string) => (
    <InspectContent m={m} facts={id === "physics" ? ["period", "pend_model"] : id === "chemistry" ? ["particles", "water_points", "part_model"] : ["cell", "organelles", "cell_model"]}>
      {id === "physics" || id === "chemistry" ? stationPanel : <CellPanel current={id} visited={m.visited} onPick={(p) => openStation("biology", p, CELL_PARTS.find((c) => c.id === p)!.label)} />}
    </InspectContent>
  );

  const missions = [...x.missions.map((e) => ({ id: e.id, label: e.title, done: x.progress[e.id]?.completed })), ...m.missions];
  const answer = useVoice((s) => s.answerFollowUp);
  const showFinish = canComplete(x, x.feedback, true) && !canComplete(x, x.feedback);

  const fallback = (
    <div className="absolute inset-0 overflow-y-auto bg-slate-100 p-4 pb-40 pt-24 text-slate-800">
      <div className="mx-auto max-w-2xl rounded-xl bg-white p-4 shadow">
        <p className="mb-2 text-sm font-semibold">3D view unavailable on this device (WebGL is off or unsupported).</p>
        <p className="mb-3 text-sm text-slate-600">Every mission still works with this interactive diagram: click two terminals to connect them, click the switch to toggle it. The other stations are in the mission panel.</p>
        {lane === "electricity" ? <CircuitDiagram large /> : stationPanel ?? <CellPanel current="" visited={m.visited} onPick={(p) => m.visit(p)} />}
      </div>
    </div>
  );

  return (
    <>
      <WorldShell
        world="science"
        kicker="Science · Classes 6-10"
        title="Science Laboratory"
        backTo={{ to: "/science", label: "Science" }}
        missions={missions}
        activeMission={lane === "electricity" ? x.missionId ?? undefined : m.lm?.id}
        onMission={(id) => {
          if (id.startsWith("electricity")) {
            setLane("electricity");
            x.startMission(id);
          } else {
            setLane("stations");
            m.setMission(id);
            useExploration.getState().inspect(null);
          }
        }}
        progress={lane === "stations" ? m.progress : undefined}
        objective={lane === "electricity" ? labObjective : m.objective}
        offline={x.offline || m.offline}
        toolbar={
          lane === "electricity" ? (
            <>
              <button className="chip chip-off" onClick={x.resetView}>
                <Crosshair size={14} aria-hidden /> Reset view
              </button>
              <button className="chip chip-off" onClick={x.resetMission}>
                <RotateCcw size={14} aria-hidden /> Reset circuit
              </button>
            </>
          ) : null
        }
        scene={
          webgl ? (
            <ExplorationCanvas def={LAB} interactables={interactables} fallback={fallback} background="#dfe7ee" far={60} near={0.04} fov={66} objective={objective?.pos ?? null} beaconHeight={1.6} exposure={1}>
              <LabScene />
            </ExplorationCanvas>
          ) : (
            fallback
          )
        }
        hud={webgl ? <ExplorationHUD def={LAB} interactables={interactables} inspect={inspect} objective={objective} visited={m.visited} /> : undefined}
        companionSignal={lane === "electricity" ? x.feedback : m.guide.feedback}
        rail={
          lane === "electricity" ? (
            <>
              {x.loadStatus === "error" && (
                <button className="btn-shell" onClick={() => void x.loadInitial()}>
                  Try loading the missions again
                </button>
              )}
              <MissionPanel />
            </>
          ) : (
            <MissionRail m={m}>
              {m.lesson && <FactCards lesson={m.lesson} ids={m.lm?.id === "lab_pendulum" ? ["pend_model"] : m.lm?.id === "lab_states" ? ["part_model"] : ["cell_model"]} />}
            </MissionRail>
          )
        }
        companion={
          lane === "electricity" ? (
            <ChiragPanel
              intro={companionLine(mission?.success_condition, x.experimentSolved && success, x.circuit.bulbOn)}
              feedback={null}
              extra={
                <>
                  {x.feedback && <ElectricityFeedback feedback={x.feedback} onAnswer={answer} />}
                  {x.feedback && mission?.success_condition === "bulb_on_with_switch" && !success && <p className="text-xs text-ink-400">Finish the circuit (bulb on, controlled by the switch) to complete this mission.</p>}
                  {showFinish && (
                    <button className="btn-shell self-start" onClick={() => void x.finishMission(true)}>
                      <Flag size={14} aria-hidden /> Finish mission anyway
                    </button>
                  )}
                </>
              }
            />
          ) : (
            <Companion m={m} intro="Predict first, then test. Change one thing at a time and tell me what you find." />
          )
        }
      />
      {x.phase === "complete" && <MissionComplete />}
    </>
  );
}
