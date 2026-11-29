/**
 * The assessment part of Chirag's feedback, shown in the mission drawer. Chirag's words (message, follow-up) are
 * spoken and captioned in the one voice dock only, so they are not repeated here.
 */
import { AlertCircle, CheckCircle2, CircleDot, ExternalLink } from "lucide-react";
import type { GuideFeedback } from "../../api/types";
import { UNDERSTANDING_TEXT } from "../mission/Screens";

export function ChiragPanel({ intro, feedback, extra }: { intro: string; feedback: GuideFeedback | null; extra?: React.ReactNode }) {
  const Icon = feedback?.understanding === "understood" ? CheckCircle2 : feedback?.understanding === "developing" ? CircleDot : AlertCircle;
  return (
    <>
      {feedback ? (
        <div className="card-paper text-sm" aria-live="polite">
          <p className="flex items-center gap-2 font-semibold text-slate-900">
            <Icon size={15} aria-hidden /> Your last explanation: {UNDERSTANDING_TEXT[feedback.understanding]}
          </p>
          {feedback.matched_ideas.length > 0 && <p className="mt-1 text-xs text-emerald-800">You used: {feedback.matched_ideas.join(", ")}</p>}
          {feedback.missing_ideas.length > 0 && <p className="text-xs text-slate-600">Still to include: {feedback.missing_ideas.join(", ")}</p>}
          <p className="mt-1 text-[11px] text-slate-500">Chirag&apos;s reply is in the voice dock below.</p>
          {feedback.sources.length > 0 && (
            <details className="mt-1 text-xs text-slate-600">
              <summary className="cursor-pointer">Sources behind this feedback</summary>
              <ul className="mt-1 space-y-0.5">
                {feedback.sources.map((s) => (
                  <li key={s.id}>
                    <a className="inline-flex items-center gap-1 text-blue-700 hover:underline" href={s.url} target="_blank" rel="noreferrer">
                      {s.title} <ExternalLink size={10} aria-hidden />
                    </a>{" "}
                    ({s.publisher})
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ) : (
        <p className="text-xs text-ink-400">{intro}</p>
      )}
      {extra}
    </>
  );
}
