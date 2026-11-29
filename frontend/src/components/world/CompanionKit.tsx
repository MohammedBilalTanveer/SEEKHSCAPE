/**
 * Voice dock + Chirag drawer content, sharing one conversation loop:
 * mission question -> student answer (voice or typed) -> feedback -> follow-up -> answer again.
 */
import { Bot, ChevronDown, ChevronUp, Eraser, Mic, Square } from "lucide-react";
import { useEffect, useState } from "react";
import type { GuideFeedback } from "../../api/types";
import { BRAND } from "../../config/brand";
import { speak, stopSpeaking, useSpeechStore } from "../../features/voice/speech";
import { GuideFeedbackCard } from "../companion/GuideCompanion";
import { VoicePanel } from "../voice/VoicePanel";

/** Follow-up state shared by the dock (question + focus) and the drawer (Answer button). */
export function useCompanionLoop(missionKey: string, feedback: GuideFeedback | null) {
  const [followUp, setFollowUp] = useState<string | null>(null);
  const [focusToken, setFocusToken] = useState(0);
  useEffect(() => setFollowUp(null), [missionKey]);
  useEffect(() => {
    if (feedback) speak(`${feedback.message} ${feedback.follow_up ?? ""}`);
  }, [feedback]);
  return {
    followUp,
    focusToken,
    answer: (q: string, clear: () => void) => {
      setFollowUp(q);
      clear();
      setFocusToken((n) => n + 1);
    },
  };
}

export function VoiceDock({
  question,
  value,
  onChange,
  onSubmit,
  busy,
  focusToken,
  label = "Your answer",
}: {
  question: string | null | undefined;
  value: string;
  onChange: (t: string) => void;
  onSubmit: (t: string) => void;
  busy: boolean;
  focusToken: number;
  label?: string;
}) {
  // Start minimised on short screens so the 3D scene stays visible; the question line stays readable.
  const [open, setOpen] = useState(() => typeof window === "undefined" || window.innerHeight >= 820);
  const speaking = useSpeechStore((s) => s.speaking);
  return (
    <section className="drawer mx-auto w-full max-w-3xl" aria-label="Voice dock: answer Chirag by speaking or typing">
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 px-3 py-2">
        <Mic size={16} className="text-world2" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          <span className="font-semibold text-world2">{BRAND.companion} asks: </span>
          <span className="text-warm">{question ?? "Explore the scene, then tell me what you found."}</span>
        </p>
        <span className="rounded-full border border-white/15 px-2 py-0.5 text-[11px] text-ink-400" title="Tutor and dictation language">
          English
        </span>
        {speaking && (
          <button className="btn-shell px-2 py-1 text-xs" onClick={stopSpeaking} aria-label="Stop Chirag speaking">
            <Square size={12} aria-hidden /> Stop speech
          </button>
        )}
        <button className="btn-shell px-2 py-1 text-xs" onClick={() => onChange("")} disabled={!value} aria-label="Clear the answer box">
          <Eraser size={12} aria-hidden /> Clear
        </button>
        <button className="tool-btn h-7 w-7" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Minimise voice dock" : "Expand voice dock"}>
          {open ? <ChevronDown size={16} aria-hidden /> : <ChevronUp size={16} aria-hidden />}
        </button>
      </div>
      {open && (
        <div className="card-paper m-2 max-h-[38vh] overflow-y-auto">
          <VoicePanel value={value} onChange={onChange} onSubmit={onSubmit} busy={busy} focusToken={focusToken} label={label} placeholder="Speak with Wispr Flow, use the browser mic, or type..." />
        </div>
      )}
    </section>
  );
}

export function ChiragDrawerContent({
  intro,
  feedback,
  error,
  onAnswer,
  extra,
}: {
  intro: string;
  feedback: GuideFeedback | null;
  error: string | null;
  onAnswer: (q: string) => void;
  extra?: React.ReactNode;
}) {
  return (
    <>
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-world text-white" aria-hidden>
          <Bot size={22} />
        </div>
        <p className="text-sm text-warm">{intro}</p>
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-red-950/60 px-3 py-2 text-sm text-red-200">
          {error} Your words are safe. Try again in a moment.
        </p>
      )}
      {feedback ? (
        <div className="[&>div]:border-paper-line [&>div]:bg-paper">
          <GuideFeedbackCard feedback={feedback} onAnswer={onAnswer} />
        </div>
      ) : (
        <p className="text-xs text-ink-400">Your feedback appears here after you answer in the voice dock below.</p>
      )}
      {extra}
    </>
  );
}
