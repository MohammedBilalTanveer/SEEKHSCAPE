import { ArrowRight, CheckCircle2, CloudOff, FlaskConical, Mic, RefreshCw, Sparkles } from "lucide-react";
import type { Understanding } from "../../api/types";
import { IS_REMOTE_API } from "../../api/client";
import { useEffect } from "react";
import { speak } from "../../features/voice/speech";
import { BRAND } from "../../config/brand";
import { useExperimentStore } from "../../store/experimentStore";

export const UNDERSTANDING_TEXT: Record<Understanding, string> = {
  not_yet: "Not yet - keep practising",
  developing: "Developing understanding",
  understood: "Understood",
};

export function LandingScreen() {
  const { loadStatus, missions, progress, enterLab, loadInitial } = useExperimentStore();
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-gradient-to-b from-slate-900/40 via-slate-900/30 to-slate-900/60 p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white/90 p-6 shadow-2xl backdrop-blur-md sm:p-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-blue-700">Voice-first 3D science lab</p>
        <h1 className="mt-1 text-4xl font-extrabold text-slate-900">{BRAND.name}</h1>
        <p className="mt-1 text-lg font-medium text-slate-700">{BRAND.labTagline}</p>
        <ul className="mt-5 space-y-2 text-sm text-slate-700">
          <li className="flex gap-2"><FlaskConical size={18} className="shrink-0 text-blue-600" aria-hidden /> Build real circuits on a 3D lab bench: battery, switch, bulb and wires.</li>
          <li className="flex gap-2"><Mic size={18} className="shrink-0 text-blue-600" aria-hidden /> Explain your thinking by voice (Wispr Flow dictation) or by typing.</li>
          <li className="flex gap-2"><Sparkles size={18} className="shrink-0 text-blue-600" aria-hidden /> Get guidance from Chirag, your lab companion.</li>
        </ul>
        {loadStatus === "loading" && (
          <p className="mt-6 animate-pulse text-sm text-slate-600">
            Connecting to the lab server...
            {IS_REMOTE_API && <span className="block text-xs">If the server was asleep, waking it up can take up to a minute.</span>}
          </p>
        )}
        {loadStatus === "error" && (
          <div role="alert" className="mt-6 rounded-lg bg-red-50 p-3 text-sm text-red-800">
            <p className="flex items-center gap-2 font-semibold"><CloudOff size={16} aria-hidden /> The lab server is not reachable.</p>
            <p>Check that the API container is running, then try again.</p>
            <button className="btn-secondary mt-2" onClick={() => loadInitial()}><RefreshCw size={14} aria-hidden /> Retry</button>
          </div>
        )}
        {loadStatus === "ready" && (
          <>
            <button className="btn-primary mt-6 w-full justify-center py-3 text-base" onClick={enterLab} autoFocus>
              Enter the Electricity Lab <ArrowRight size={18} aria-hidden />
            </button>
            <p className="mt-3 text-center text-xs text-slate-500">
              {missions.filter((m) => progress[m.id]?.completed).length} of {missions.length} missions completed on this device
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export function MissionBriefing() {
  const { missions, missionId, beginExperiment } = useExperimentStore();
  const mission = missions.find((m) => m.id === missionId);
  // Spoken mission briefing (shown as text too).
  useEffect(() => {
    if (mission) speak(`Mission ${mission.order}: ${mission.title}. ${mission.intro_text}`);
  }, [mission]);
  if (!mission) return null;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-900/30 p-4" role="dialog" aria-modal="true" aria-labelledby="briefing-title">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Mission {String(mission.order).padStart(2, "0")} briefing</p>
        <h2 id="briefing-title" className="text-2xl font-bold text-slate-900">{mission.title}</h2>
        <p className="mt-3 text-slate-700">{mission.intro_text}</p>
        <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-900"><strong>Goal:</strong> {mission.objective}</p>
        <p className="mt-3 text-xs text-slate-500">Tip: click a terminal, then another terminal to lay a wire. Click a wire to select and remove it. Click the switch lever to open or close it. Drag to look around.</p>
        <button className="btn-primary mt-5 w-full justify-center py-3" onClick={beginExperiment} autoFocus>
          Start experiment <ArrowRight size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function MissionComplete() {
  const { missions, completion, feedback, startMission, resetMission } = useExperimentStore();
  if (!completion) return null;
  const mission = missions.find((m) => m.id === completion.missionId);
  const next = missions.find((m) => mission && m.order === mission.order + 1);
  if (!mission) return null;
  return (
    <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="complete-title">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <CheckCircle2 size={36} className="text-emerald-600" aria-hidden />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Mission complete</p>
            <h2 id="complete-title" className="text-2xl font-bold text-slate-900">{mission.title}</h2>
          </div>
        </div>
        <p className="mt-3 text-slate-700">{mission.completion_message}</p>
        {feedback && (
          <blockquote className="mt-3 rounded-lg border-l-4 border-blue-500 bg-blue-50 p-3 text-sm text-slate-800">
            <span className="font-semibold text-blue-800">Chirag says: </span>
            {feedback.message}
            {feedback.next_hint && <span className="mt-1 block text-slate-600">Next challenge: {feedback.next_hint}</span>}
          </blockquote>
        )}
        <dl className="mt-4 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-slate-500">Experiment</dt>
            <dd className="font-semibold text-slate-900">Closed circuit verified</dd>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <dt className="text-slate-500">Your explanation</dt>
            <dd className="font-semibold text-slate-900">{completion.understanding ? UNDERSTANDING_TEXT[completion.understanding] : "Not reviewed (tutor unavailable)"}</dd>
          </div>
          {completion.understanding !== "understood" && (
            <div className="rounded-lg bg-amber-50 p-3 sm:col-span-2">
              <dt className="text-amber-700">Practise next</dt>
              <dd className="text-amber-900">Explain the circuit using the idea of a complete path and what the switch does to it.</dd>
            </div>
          )}
        </dl>
        <p className="mt-3 text-xs text-slate-500">{completion.saved ? "Progress saved anonymously on the lab server." : "Progress saved on this device only (server save unavailable)."}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {next && (
            <button className="btn-primary" onClick={() => startMission(next.id)} autoFocus>
              Next: {next.title} <ArrowRight size={16} aria-hidden />
            </button>
          )}
          <button className="btn-secondary" onClick={resetMission}>
            <RefreshCw size={16} aria-hidden /> Replay mission
          </button>
        </div>
      </div>
    </div>
  );
}
