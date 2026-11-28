import { ArrowRight, CheckCircle2, CircleDashed, Crosshair, FlipHorizontal, Lightbulb, Power, RefreshCw, RotateCcw, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GuideCompanion } from "../components/companion/GuideCompanion";
import { PlatformLayout } from "../components/platform/PlatformLayout";
import { VoicePanel } from "../components/voice/VoicePanel";
import { terminalLabel } from "../components/workshop/WorkshopParts";
import { WorkshopScene } from "../components/workshop/WorkshopScene";
import { hasWebGL, SceneErrorBoundary } from "../components/lab/LabCanvas";
import { SceneFailed } from "../components/learning/LessonKit";
import { getWorkshopMission, WORKSHOP_MISSIONS } from "../features/workshop/missions";
import { fmtA, fmtV } from "../features/workshop/solver";
import { useWorkshopStore } from "../features/workshop/workshopStore";
import { speak } from "../features/voice/speech";
import { UNDERSTANDING_TEXT } from "../components/mission/Screens";

function Briefing() {
  const s = useWorkshopStore();
  const m = getWorkshopMission(s.missionId)!;
  const [prediction, setPrediction] = useState(s.prediction);
  useEffect(() => {
    speak(`Mission ${m.order}: ${m.title}. ${m.briefing} ${m.predictPrompt}`);
  }, [m]);
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="ws-brief">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Circuit Workshop · Mission {m.order}</p>
        <h2 id="ws-brief" className="text-2xl font-bold text-slate-900">{m.title}</h2>
        <p className="mt-2 text-slate-700">{m.briefing}</p>
        <p className="mt-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900"><strong>Goal:</strong> {m.objective}</p>
        <div className="mt-4">
          <VoicePanel
            value={prediction}
            onChange={setPrediction}
            onSubmit={(t) => {
              s.savePrediction(t);
              s.begin();
            }}
            prompt={m.predictPrompt}
            label="Your prediction"
            placeholder="Say or type what you think will happen..."
            submitLabel="Save prediction and start"
          />
        </div>
        <button className="btn-ghost mt-2" onClick={s.begin}>
          Skip prediction <ArrowRight size={14} aria-hidden />
        </button>
      </div>
    </div>
  );
}

function Complete() {
  const s = useWorkshopStore();
  const m = getWorkshopMission(s.missionId)!;
  const next = WORKSHOP_MISSIONS.find((x) => x.order === m.order + 1);
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="ws-done">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
          <CheckCircle2 size={16} aria-hidden /> Mission complete
        </p>
        <h2 id="ws-done" className="text-2xl font-bold text-slate-900">{m.title}</h2>
        <p className="mt-2 text-slate-700">{s.verdict.status}</p>
        {s.prediction && (
          <p className="mt-2 text-sm text-slate-700">
            <strong>Your prediction:</strong> "{s.prediction}". Compare it with what you observed.
          </p>
        )}
        {s.feedback && (
          <blockquote className="mt-3 rounded-lg border-l-4 border-blue-500 bg-blue-50 p-3 text-sm text-slate-800">
            <span className="font-semibold text-blue-800">Chirag says: </span>
            {s.feedback.message}
          </blockquote>
        )}
        <p className="mt-2 text-sm">Explanation: <strong>{s.feedback ? UNDERSTANDING_TEXT[s.feedback.understanding] : "Not reviewed (tutor unavailable)"}</strong></p>
        <p className="mt-1 text-xs text-slate-500">{s.saved ? "Verified and saved on the lab server." : "Saved on this device only (server save unavailable)."}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {next && (
            <button className="btn-primary" onClick={() => s.start(next.id)} autoFocus>
              Next: {next.title} <ArrowRight size={16} aria-hidden />
            </button>
          )}
          <button className="btn-secondary" onClick={() => (s.start(m.id), s.begin())}>
            <RefreshCw size={16} aria-hidden /> Replay
          </button>
        </div>
      </div>
    </div>
  );
}

function ControlsPanel() {
  const s = useWorkshopStore();
  const m = getWorkshopMission(s.missionId)!;
  const terminals = s.parts.flatMap((p) => (["a", "b"] as const).map((e) => ({ id: `${p.id}.${e}`, label: terminalLabel(p, e) })));
  const [from, setFrom] = useState(terminals[0]?.id ?? "");
  const [to, setTo] = useState(terminals[2]?.id ?? "");
  useEffect(() => {
    setFrom(terminals[0]?.id ?? "");
    setTo(terminals[2]?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.missionId]);
  const label = (t: string) => terminals.find((x) => x.id === t)?.label ?? t;
  const bat = s.parts.find((p) => p.kind === "battery");
  const r1 = s.parts.find((p) => p.id === "r1");
  const rh = s.parts.find((p) => p.kind === "rheostat");
  const sw = s.parts.find((p) => p.kind === "switch");
  const ok = s.verdict.success;

  return (
    <section className="panel flex flex-col gap-3" aria-labelledby="ws-title">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Circuit Workshop · Mission {m.order}</p>
        <h1 id="ws-title" className="text-xl font-bold text-slate-900">{m.title}</h1>
        <p className="text-sm text-slate-600">{m.objective}</p>
      </div>
      <div role="status" aria-live="polite" className={`flex items-start gap-2 rounded-lg p-3 text-sm ${ok ? "bg-emerald-50 text-emerald-900" : s.result.shortCircuit || s.result.blownFuses.length ? "bg-red-50 text-red-900" : "bg-slate-50 text-slate-800"}`}>
        {ok ? <CheckCircle2 size={18} className="shrink-0" aria-hidden /> : <CircleDashed size={18} className="shrink-0" aria-hidden />}
        <span>{s.verdict.status}</span>
      </div>
      {s.notice && <p role="alert" className="rounded-md bg-amber-100 px-3 py-2 text-sm text-amber-900">{s.notice}</p>}

      <dl className="grid grid-cols-2 gap-2 text-xs">
        {s.parts
          .filter((p) => p.kind !== "battery")
          .map((p) => {
            const r = s.result.parts[p.id];
            return (
              <div key={p.id} className="rounded bg-slate-50 px-2 py-1">
                <dt className="font-semibold text-slate-700">{p.label}</dt>
                <dd className="text-slate-600">
                  {p.kind === "voltmeter" ? fmtV(r.voltage) : p.kind === "fuse" ? (r.blown ? "BLOWN" : `intact, ${fmtA(r.current)}`) : `${fmtA(r.current)}, ${fmtV(r.voltage)}`}
                  {p.kind === "bulb" && ` · ${Math.round(r.brightness * 100)}% bright`}
                  {p.kind === "led" && (r.lit ? (r.overcurrent ? " · too much current!" : " · lit") : " · off")}
                </dd>
              </div>
            );
          })}
      </dl>

      <div className="flex flex-wrap gap-2">
        {m.controls.includes("flipLed") && (
          <button className="btn-secondary" onClick={() => s.updatePart("led", { reversed: !s.parts.find((p) => p.id === "led")?.reversed })}>
            <FlipHorizontal size={14} aria-hidden /> Flip LED
          </button>
        )}
        {m.controls.includes("switch") && sw && (
          <button className="btn-secondary" aria-pressed={sw.closed} onClick={() => s.updatePart(sw.id, { closed: !sw.closed })}>
            <Power size={14} aria-hidden /> {sw.closed ? "Open switch" : "Close switch"}
          </button>
        )}
        {m.controls.includes("fuseReset") && (
          <button className="btn-secondary" onClick={s.replaceFuse}>
            <RotateCcw size={14} aria-hidden /> Replace fuse
          </button>
        )}
        <button className="btn-secondary" onClick={s.showHint} disabled={s.hintIndex >= m.hints.length - 1}>
          <Lightbulb size={14} aria-hidden /> Hint
        </button>
        <button className="btn-ghost" onClick={() => (s.start(m.id), s.begin())}>
          <RefreshCw size={14} aria-hidden /> Reset
        </button>
        <button className="btn-ghost" onClick={s.resetView}>
          <Crosshair size={14} aria-hidden /> View
        </button>
      </div>

      {m.controls.includes("batteryVoltage") && bat && (
        <label className="text-sm text-slate-700">
          Battery voltage: <strong>{bat.value} V</strong>
          <input type="range" min={1.5} max={9} step={1.5} value={bat.value} onChange={(e) => s.updatePart("bat", { value: Number(e.target.value) })} className="w-full" />
        </label>
      )}
      {m.controls.includes("resistorValue") && r1 && (
        <label className="flex items-center gap-2 text-sm text-slate-700">
          Resistor:
          <select className="rounded border border-slate-300 px-2 py-1" value={r1.value} onChange={(e) => s.updatePart("r1", { value: Number(e.target.value), label: `Resistor ${e.target.value} ohm` })}>
            {[10, 20, 50].map((v) => (
              <option key={v} value={v}>{v} ohm</option>
            ))}
          </select>
        </label>
      )}
      {m.controls.includes("rheostat") && rh && (
        <label className="text-sm text-slate-700">
          Rheostat resistance: <strong>{rh.value} ohm</strong>
          <input type="range" min={0} max={24} step={2} value={rh.value} onChange={(e) => s.updatePart(rh.id, { value: Number(e.target.value) })} className="w-full" />
        </label>
      )}
      {m.controls.includes("recordReading") && (
        <div className="rounded-lg border border-slate-200 p-2">
          <button className="btn-primary" onClick={s.recordReading}>
            <Save size={14} aria-hidden /> Record reading
          </button>
          <table className="mt-2 w-full text-left text-xs">
            <caption className="sr-only">Recorded readings</caption>
            <thead>
              <tr className="text-slate-500"><th>Battery</th><th>V (meter)</th><th>I (meter)</th><th>V / I</th></tr>
            </thead>
            <tbody>
              {s.observations.readings.length === 0 && <tr><td colSpan={4} className="text-slate-400">No readings yet.</td></tr>}
              {s.observations.readings.map((r) => (
                <tr key={`${r.volts}-${r.resistance}`}>
                  <td>{r.volts} V</td><td>{fmtV(r.meterV)}</td><td>{fmtA(r.meterI)}</td><td>{(r.meterV / r.meterI).toFixed(1)} ohm</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {s.hintIndex >= 0 && (
        <ol className="list-decimal space-y-1 rounded-lg bg-slate-50 p-3 pl-7 text-sm text-slate-700" aria-label="Hints">
          {m.hints.slice(0, s.hintIndex + 1).map((h) => <li key={h}>{h}</li>)}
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

      <details className="rounded-lg border border-slate-200 bg-white/70 p-2">
        <summary className="cursor-pointer text-sm font-semibold text-slate-700">Keyboard wiring and wire list ({s.wires.length})</summary>
        <form
          className="mt-2 flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            s.connect(from, to);
          }}
        >
          {[["From", from, setFrom], ["To", to, setTo]].map(([lbl, val, setter]) => (
            <label key={lbl as string} className="flex flex-col text-xs text-slate-600">
              {lbl as string}
              <select className="rounded-md border border-slate-300 bg-white px-2 py-1 text-sm" value={val as string} onChange={(e) => (setter as (v: string) => void)(e.target.value)}>
                {terminals.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </label>
          ))}
          <button type="submit" className="btn-secondary">Add wire</button>
        </form>
        <ul className="mt-2 space-y-1 text-sm" aria-label="Wires">
          {s.wires.map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1">
              <span>{label(w.from)} to {label(w.to)}</span>
              <button className="text-red-700" onClick={() => s.deleteWire(w.id)} aria-label={`Remove wire from ${label(w.from)} to ${label(w.to)}`}>
                <Trash2 size={14} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      </details>
      <p className="text-[11px] text-slate-500">Simplified educational model (ideal wires, fixed-resistance bulbs, a 2 V LED). Not an engineering simulator.</p>
    </section>
  );
}

export default function CircuitWorkshopPage() {
  const s = useWorkshopStore();
  const m = getWorkshopMission(s.missionId)!;
  const [webgl] = useState(hasWebGL);
  useEffect(() => {
    if (!s.attemptId && s.phase === "briefing") s.start(s.missionId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const canFinishAnyway = s.verdict.success && s.feedback?.understanding === "not_yet";

  return (
    <PlatformLayout title="Circuit Workshop" fill>
      <div className="flex h-full flex-col">
        <nav aria-label="Workshop missions" className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white/80 px-3 py-1.5">
          <Link to="/science" className="mr-2 text-xs font-semibold text-slate-500 hover:underline">Science</Link>
          {WORKSHOP_MISSIONS.map((x) => (
            <button
              key={x.id}
              onClick={() => s.start(x.id)}
              aria-current={x.id === s.missionId ? "step" : undefined}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${x.id === s.missionId ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}
            >
              {x.order}. {x.title}
            </button>
          ))}
        </nav>
        <div className="relative flex-1 overflow-y-auto lg:overflow-hidden">
          <div className="relative h-[50vh] w-full lg:absolute lg:inset-0 lg:h-auto">
            {webgl ? (
              <SceneErrorBoundary fallback={<SceneFailed />}>
                <WorkshopScene />
              </SceneErrorBoundary>
            ) : (
              <div className="grid h-full place-items-center bg-slate-100 p-4 text-center text-sm text-slate-600">
                3D view unavailable. Use the keyboard wiring panel and the live readings: every mission still works.
              </div>
            )}
          </div>
          <div className="pointer-events-none relative z-10 flex flex-col gap-3 p-3 lg:absolute lg:inset-0 lg:flex-row lg:items-start lg:justify-between">
            <div className="pointer-events-auto w-full lg:max-h-full lg:w-[350px] lg:overflow-y-auto">
              <ControlsPanel />
            </div>
            <div className="pointer-events-auto w-full lg:max-h-full lg:w-[380px] lg:overflow-y-auto">
              <GuideCompanion
                intro={s.verdict.success ? `It works! ${m.explainPrompt}` : "Build the circuit on the bench. When it works, explain what you observed."}
                question={s.verdict.success ? m.explainPrompt : m.predictPrompt}
                value={s.explanation}
                onChange={s.setExplanation}
                onSubmit={(t) => void s.submitExplanation(t)}
                busy={s.tutorStatus === "loading"}
                feedback={s.feedback}
                error={s.tutorStatus === "error" ? s.tutorError : null}
              />
              {(canFinishAnyway || (s.verdict.success && s.tutorStatus === "error")) && (
                <button className="btn-secondary mt-2" onClick={() => void s.finish(true)}>
                  Finish mission anyway
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      {s.phase === "briefing" && <Briefing />}
      {s.phase === "complete" && <Complete />}
    </PlatformLayout>
  );
}
