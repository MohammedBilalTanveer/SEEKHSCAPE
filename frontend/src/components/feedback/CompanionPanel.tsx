import { AlertCircle, CheckCircle2, CircleDot, MessageCircleReply, Volume2 } from "lucide-react";
import type { TutorFeedback } from "../../api/types";
import { speak } from "../../features/voice/speech";
import { UNDERSTANDING_TEXT } from "../mission/Screens";

const MISCONCEPTION_TEXT: Record<string, string> = {
  one_wire_enough: "Idea to revisit: one wire is enough",
  current_used_up: "Idea to revisit: current gets used up",
  switch_decoration: "Idea to revisit: the switch does nothing",
  open_circuit_glows: "Idea to revisit: a bulb glows in an open circuit",
};

export function ElectricityFeedback({ feedback, onAnswer }: { feedback: TutorFeedback; onAnswer: (question: string) => void }) {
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
      <p className="mt-2 text-[11px] text-slate-600">
        Tutor: {feedback.provider === "gemini" ? "Gemini (AI)" : "built-in rules (works offline)"}
        {feedback.fallback_used ? " - AI unavailable, used built-in rules" : ""}
      </p>
    </div>
  );
}

export function companionLine(missionKind: string | undefined, solved: boolean, bulbOn: boolean): string {
  if (missionKind === "explanation_understood") return "Watch the bulb as you flip the switch. Then tell me, in your own words, why it behaves that way.";
  if (solved) return "The bulb is glowing! Before we finish, explain to me why it works. I will check your reasoning.";
  if (bulbOn) return "Light! But can the switch turn it off? Make the switch part of the loop.";
  return "Hi, I'm Chirag, your lab companion. Build the circuit on the bench, and I'll help when you get stuck.";
}
