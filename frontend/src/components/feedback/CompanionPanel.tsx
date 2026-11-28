import { AlertCircle, Bot, CheckCircle2, CircleDot, Flag, MessageCircleReply, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { speak } from "../../features/voice/speech";
import { BRAND } from "../../config/brand";
import type { TutorFeedback } from "../../api/types";
import { isExperimentSuccess } from "../../features/circuit/circuitEngine";
import { useExperimentStore, canComplete } from "../../store/experimentStore";
import { UNDERSTANDING_TEXT } from "../mission/Screens";
import { ExplanationInput } from "../voice/ExplanationInput";

const MISCONCEPTION_TEXT: Record<string, string> = {
  one_wire_enough: "Idea to revisit: one wire is enough",
  current_used_up: "Idea to revisit: current gets used up",
  switch_decoration: "Idea to revisit: the switch does nothing",
  open_circuit_glows: "Idea to revisit: a bulb glows in an open circuit",
};

function FeedbackCard({ feedback, onAnswer }: { feedback: TutorFeedback; onAnswer: (question: string) => void }) {
  const Icon = feedback.understanding === "understood" ? CheckCircle2 : feedback.understanding === "developing" ? CircleDot : AlertCircle;
  const tone =
    feedback.understanding === "understood"
      ? "border-emerald-200 bg-emerald-50"
      : feedback.understanding === "developing"
        ? "border-blue-200 bg-blue-50"
        : "border-amber-200 bg-amber-50";
  return (
    <div className={`rounded-lg border p-3 text-sm ${tone}`} aria-live="polite">
      <p className="flex items-center gap-2 font-semibold text-slate-900">
        <Icon size={16} aria-hidden /> {UNDERSTANDING_TEXT[feedback.understanding]}
      </p>
      <p className="mt-1 text-slate-800">{feedback.message}</p>
      {feedback.misconception && <p className="mt-1 text-xs font-medium text-amber-800">{MISCONCEPTION_TEXT[feedback.misconception] ?? feedback.misconception}</p>}
      {feedback.next_hint && <p className="mt-2 text-slate-700"><strong>Chirag asks:</strong> {feedback.next_hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {feedback.next_hint && (
          <button className="btn-secondary px-2 py-1 text-xs" onClick={() => onAnswer(feedback.next_hint!)}>
            <MessageCircleReply size={12} aria-hidden /> Answer Chirag
          </button>
        )}
        <button className="btn-ghost px-2 py-1 text-xs" onClick={() => speak(`${feedback.message} ${feedback.next_hint ?? ""}`, { force: true })}>
          <Volume2 size={12} aria-hidden /> Play aloud
        </button>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">
        Tutor: {feedback.provider === "gemini" ? "Gemini (AI)" : "built-in rules (works offline)"}
        {feedback.fallback_used ? " - AI unavailable, used built-in rules" : ""}
      </p>
    </div>
  );
}

function companionLine(missionKind: string | undefined, solved: boolean, bulbOn: boolean): string {
  if (missionKind === "explanation_understood") return "Watch the bulb as you flip the switch. Then tell me, in your own words, why it behaves that way.";
  if (solved) return "The bulb is glowing! Before we finish, explain to me why it works. I will check your reasoning.";
  if (bulbOn) return "Light! But can the switch turn it off? Make the switch part of the loop.";
  return "Hi, I'm Chirag, your lab companion. Build the circuit on the bench, and I'll help when you get stuck.";
}

export function CompanionPanel() {
  const s = useExperimentStore();
  const mission = s.missions.find((m) => m.id === s.missionId);
  const success = isExperimentSuccess(s.circuit);
  const showFinish = canComplete(s, s.feedback, true) && !canComplete(s, s.feedback);
  const [followUp, setFollowUp] = useState<string | null>(null);
  const [focusToken, setFocusToken] = useState(0);

  // Chirag speaks each new piece of feedback (captions are always shown; muting is global).
  useEffect(() => {
    if (s.feedback) speak(`${s.feedback.message} ${s.feedback.next_hint ?? ""}`);
  }, [s.feedback]);
  useEffect(() => setFollowUp(null), [s.missionId]);

  const answer = (question: string) => {
    setFollowUp(question);
    s.setExplanation("");
    s.setVoiceState("typed_ready");
    setFocusToken((n) => n + 1);
  };

  return (
    <section aria-labelledby="companion-title" className="panel flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-600 text-white" aria-hidden>
          <Bot size={22} />
        </div>
        <div>
          <h2 id="companion-title" className="text-sm font-bold text-slate-900">{BRAND.companion} - lab companion</h2>
          <p className="text-sm text-slate-700">{companionLine(mission?.success_condition, s.experimentSolved && success, s.circuit.bulbOn)}</p>
        </div>
      </div>

      <ExplanationInput prompt={followUp} focusToken={focusToken} />

      {s.tutorStatus === "error" && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {s.tutorError} Your explanation and circuit are safe. Try again in a moment.
        </p>
      )}
      {s.feedback && <FeedbackCard feedback={s.feedback} onAnswer={answer} />}
      {s.feedback && mission?.success_condition === "bulb_on_with_switch" && !success && (
        <p className="text-xs text-slate-600">Finish the circuit (bulb on, controlled by the switch) to complete this mission.</p>
      )}
      {showFinish && (
        <div className="flex flex-col gap-1 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
          <span>Want another try? Edit your explanation above and submit again. Or finish now and practise this idea later.</span>
          <button className="btn-secondary self-start" onClick={() => void s.finishMission(true)}>
            <Flag size={14} aria-hidden /> Finish mission anyway
          </button>
        </div>
      )}
    </section>
  );
}
