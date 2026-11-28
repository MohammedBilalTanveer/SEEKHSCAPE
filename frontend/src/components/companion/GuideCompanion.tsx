import { AlertCircle, Bot, CheckCircle2, CircleDot, ExternalLink, MessageCircleReply, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { GuideFeedback } from "../../api/types";
import { BRAND } from "../../config/brand";
import { speak } from "../../features/voice/speech";
import { UNDERSTANDING_TEXT } from "../mission/Screens";
import { VoicePanel } from "../voice/VoicePanel";

export function GuideFeedbackCard({ feedback, onAnswer }: { feedback: GuideFeedback; onAnswer?: (q: string) => void }) {
  const Icon = feedback.understanding === "understood" ? CheckCircle2 : feedback.understanding === "developing" ? CircleDot : AlertCircle;
  const tone =
    feedback.understanding === "understood" ? "border-emerald-200 bg-emerald-50" : feedback.understanding === "developing" ? "border-blue-200 bg-blue-50" : "border-amber-200 bg-amber-50";
  return (
    <div className={`rounded-lg border p-3 text-sm ${tone}`} aria-live="polite">
      <p className="flex items-center gap-2 font-semibold text-slate-900">
        <Icon size={16} aria-hidden /> {UNDERSTANDING_TEXT[feedback.understanding]}
      </p>
      <p className="mt-1 text-slate-800">{feedback.message}</p>
      {feedback.matched_ideas.length > 0 && <p className="mt-1 text-xs text-emerald-800">You used: {feedback.matched_ideas.join(", ")}</p>}
      {feedback.missing_ideas.length > 0 && <p className="text-xs text-slate-600">Still to include: {feedback.missing_ideas.join(", ")}</p>}
      {feedback.follow_up && (
        <p className="mt-2 text-slate-700">
          <strong>{BRAND.companion} asks:</strong> {feedback.follow_up}
        </p>
      )}
      <div className="mt-2 flex flex-wrap gap-2">
        {feedback.follow_up && onAnswer && (
          <button className="btn-secondary px-2 py-1 text-xs" onClick={() => onAnswer(feedback.follow_up!)}>
            <MessageCircleReply size={12} aria-hidden /> Answer {BRAND.companion}
          </button>
        )}
        <button className="btn-ghost px-2 py-1 text-xs" onClick={() => speak(`${feedback.message} ${feedback.follow_up ?? ""}`, { force: true })}>
          <Volume2 size={12} aria-hidden /> Play aloud
        </button>
      </div>
      {feedback.sources.length > 0 && (
        <details className="mt-2 text-xs text-slate-600">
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
      <p className="mt-2 text-[11px] text-slate-500">Tutor: built-in rubric (works offline), grounded in this lesson's reviewed content.</p>
    </div>
  );
}

export interface GuideCompanionProps {
  intro: string;
  value: string;
  onChange: (t: string) => void;
  onSubmit: (t: string) => void;
  busy: boolean;
  feedback: GuideFeedback | null;
  error: string | null;
  label?: string;
  placeholder?: string;
  /** Prediction / mission question shown above the box until a follow-up replaces it. */
  question?: string | null;
}

/** Shared Chirag panel: intro line, voice-first input, captioned + spoken feedback and follow-up loop. */
export function GuideCompanion({ intro, value, onChange, onSubmit, busy, feedback, error, label, placeholder, question }: GuideCompanionProps) {
  const [followUp, setFollowUp] = useState<string | null>(null);
  const [focusToken, setFocusToken] = useState(0);
  useEffect(() => {
    if (feedback) speak(`${feedback.message} ${feedback.follow_up ?? ""}`);
  }, [feedback]);
  useEffect(() => setFollowUp(null), [question]);

  return (
    <section className="panel flex flex-col gap-3" aria-label={`${BRAND.companion}, your learning companion`}>
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-600 text-white" aria-hidden>
          <Bot size={22} />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900">{BRAND.companion}</h2>
          <p className="text-sm text-slate-700">{intro}</p>
        </div>
      </div>
      <VoicePanel
        value={value}
        onChange={onChange}
        onSubmit={onSubmit}
        busy={busy}
        prompt={followUp ?? question}
        focusToken={focusToken}
        label={label}
        placeholder={placeholder}
      />
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error} Your words are safe. Try again in a moment.
        </p>
      )}
      {feedback && (
        <GuideFeedbackCard
          feedback={feedback}
          onAnswer={(q) => {
            setFollowUp(q);
            onChange("");
            setFocusToken((n) => n + 1);
          }}
        />
      )}
    </section>
  );
}
