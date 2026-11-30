import { AlertTriangle, CheckCircle2, CircleDashed, Lightbulb, Power, RotateCcw, Trash2, Zap } from "lucide-react";
import { useState } from "react";
import { TERMINAL_IDS, TERMINAL_LABELS, type TerminalId } from "../../features/circuit/circuitTypes";
import { missionGuidance, STATUS_TEXT, type Tone } from "../../features/missions/guidance";
import { useExperimentStore } from "../../store/experimentStore";
import { CircuitDiagram } from "./CircuitDiagram";

const TONE_CLASS: Record<Tone, string> = {
  info: "border-blue-200 bg-blue-50 text-blue-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  danger: "border-red-200 bg-red-50 text-red-900",
};

function StatusBadge() {
  const circuit = useExperimentStore((s) => s.circuit);
  const Icon = circuit.bulbOn ? CheckCircle2 : circuit.shortCircuit ? AlertTriangle : CircleDashed;
  const color = circuit.bulbOn ? "bg-emerald-600" : circuit.shortCircuit ? "bg-red-600" : circuit.status === "switch_open" ? "bg-amber-600" : "bg-slate-600";
  return (
    <div role="status" aria-live="polite" className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold text-white ${color}`}>
      <Icon size={16} aria-hidden /> {STATUS_TEXT[circuit.status]}
    </div>
  );
}

function ConnectForm() {
  const connect = useExperimentStore((s) => s.connect);
  const [from, setFrom] = useState<TerminalId>("battery.pos");
  const [to, setTo] = useState<TerminalId>("switch.a");
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        connect(from, to);
      }}
    >
      <label className="flex flex-col text-xs text-slate-600">
        From
        <select className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" value={from} onChange={(e) => setFrom(e.target.value as TerminalId)}>
          {TERMINAL_IDS.map((t) => (
            <option key={t} value={t}>{TERMINAL_LABELS[t]}</option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-xs text-slate-600">
        To
        <select className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" value={to} onChange={(e) => setTo(e.target.value as TerminalId)}>
          {TERMINAL_IDS.map((t) => (
            <option key={t} value={t}>{TERMINAL_LABELS[t]}</option>
          ))}
        </select>
      </label>
      <button type="submit" className="btn-secondary">Add wire</button>
    </form>
  );
}

export function MissionPanel() {
  const s = useExperimentStore();
  const mission = s.missions.find((m) => m.id === s.missionId);
  const [showTools, setShowTools] = useState(false);
  if (!mission) return null;
  const guidance = missionGuidance(mission, s.circuit, s.pendingTerminal, s.experimentSolved);

  return (
    <section aria-labelledby="mission-title" className="panel flex flex-col gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Mission {String(mission.order).padStart(2, "0")}</p>
        <h2 id="mission-title" className="text-xl font-bold text-slate-900">{mission.title}</h2>
        <p className="mt-1 text-sm text-slate-600">{mission.objective}</p>
      </div>

      <StatusBadge />

      <div className={`rounded-lg border p-3 text-sm ${TONE_CLASS[guidance.tone]}`}>
        <p className="font-semibold">Next step</p>
        <p>{guidance.step}</p>
      </div>

      {s.notice && (
        <p role="alert" className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">
          {s.notice}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={s.toggleSwitch} aria-pressed={s.switchOn}>
          <Power size={16} aria-hidden /> {s.switchOn ? "Open switch" : "Close switch"}
        </button>
        <button className="btn-secondary" onClick={s.showNextHint} disabled={s.hintIndex >= mission.hints.length - 1}>
          <Lightbulb size={16} aria-hidden /> Hint
        </button>
        <button className="btn-ghost" onClick={s.resetMission}>
          <RotateCcw size={16} aria-hidden /> Reset
        </button>
      </div>

      {s.hintIndex >= 0 && (
        <ol className="list-decimal space-y-1 rounded-lg bg-slate-50 p-3 pl-7 text-sm text-slate-700" aria-label="Hints">
          {mission.hints.slice(0, s.hintIndex + 1).map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ol>
      )}

      {s.selectedWireId && (
        <div className="flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 p-2 text-sm">
          <span>Wire selected</span>
          <button className="btn-danger" onClick={() => s.deleteWire(s.selectedWireId!)}>
            <Trash2 size={14} aria-hidden /> Remove wire
          </button>
        </div>
      )}

      <details className="rounded-lg border border-slate-200 bg-white/70 p-2" open={showTools} onToggle={(e) => setShowTools((e.target as HTMLDetailsElement).open)}>
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">
          <Zap size={14} className="mr-1 inline" aria-hidden />
          Circuit diagram and keyboard controls ({s.wires.length} wire{s.wires.length === 1 ? "" : "s"})
        </summary>
        <div className="mt-2 space-y-3">
          <CircuitDiagram />
          <ConnectForm />
          <ul className="space-y-1 text-sm" aria-label="Wires">
            {s.wires.length === 0 && <li className="text-slate-600">No wires yet.</li>}
            {s.wires.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1">
                <span>
                  {TERMINAL_LABELS[w.from]} to {TERMINAL_LABELS[w.to]}
                </span>
                <button className="text-red-700 hover:underline" onClick={() => s.deleteWire(w.id)} aria-label={`Remove wire from ${TERMINAL_LABELS[w.from]} to ${TERMINAL_LABELS[w.to]}`}>
                  <Trash2 size={14} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </details>
    </section>
  );
}
