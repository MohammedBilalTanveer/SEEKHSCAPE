import { ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
import type { GuideFeedback } from "../../api/types";
import { UNDERSTANDING_TEXT } from "../mission/Screens";

/** Completion / not-yet-explored state shown in Chirag's drawer for guide missions. */
export function MissionOutcome({
  explored,
  feedback,
  completed,
  onFinishAnyway,
  onNext,
  onKeepExploring,
}: {
  explored: boolean;
  feedback: GuideFeedback | null;
  completed: { saved: boolean } | null;
  onFinishAnyway: () => void;
  onNext?: () => void;
  onKeepExploring: () => void;
}) {
  if (completed)
    return (
      <div className="card-paper text-sm" role="status">
        <p className="flex items-center gap-2 font-semibold text-emerald-700">
          <CheckCircle2 size={16} aria-hidden /> Mission complete
        </p>
        <p className="text-slate-700">Explanation: {feedback ? UNDERSTANDING_TEXT[feedback.understanding] : "not reviewed"}</p>
        <p className="text-xs text-slate-600">{completed.saved ? "Verified and saved on the server." : "Saved on this device only."}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {onNext && (
            <button className="btn-world" onClick={onNext}>
              Next mission <ArrowRight size={14} aria-hidden />
            </button>
          )}
          <button className="btn-ghost" onClick={onKeepExploring}>
            <RefreshCw size={14} aria-hidden /> Keep exploring
          </button>
        </div>
      </div>
    );
  if (feedback && !explored) return <p className="text-xs text-ink-400">Complete every item in the checklist to finish this mission.</p>;
  if (explored && feedback?.understanding === "not_yet")
    return (
      <button className="btn-shell self-start" onClick={onFinishAnyway}>
        Finish mission anyway
      </button>
    );
  return null;
}
