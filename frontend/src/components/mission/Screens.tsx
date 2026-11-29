import { ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
import type { Understanding } from "../../api/types";
import { useExperimentStore } from "../../store/experimentStore";

export const UNDERSTANDING_TEXT: Record<Understanding, string> = {
  not_yet: "Not yet - keep practising",
  developing: "Developing understanding",
  understood: "Understood",
};

export function MissionComplete() {
  const { missions, completion, feedback, startMission, resetMission } = useExperimentStore();
  if (!completion) return null;
  const mission = missions.find((m) => m.id === completion.missionId);
  const next = missions.find((m) => mission && m.order === mission.order + 1);
  if (!mission) return null;
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-slate-900/60 p-4" role="dialog" aria-modal="true" aria-labelledby="complete-title">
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
