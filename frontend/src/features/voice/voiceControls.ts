/**
 * FROZEN CONTRACT: the only interface other parts of the app (the home page's welcome panel, quizzes) use to reach
 * the voice system. There is one microphone, one conversation and one Chirag; this hook never creates another.
 */
import { micSupported, setHandsFree, stopListening, talk } from "./recogniser";
import { speechBusy, stopSpeaking } from "./speech";
import { STATUS_TEXT } from "./voiceMachine";
import { micHooks, useVoice } from "./voiceSession";

/** Canonical lifecycle (master specification 6.9). */
export type VoiceLifecycle =
  | "idle" | "requesting_permission" | "listening" | "transcribing" | "reviewing" | "understanding" | "navigating" | "guiding"
  | "executing" | "awaiting_confirmation" | "thinking" | "speaking" | "quiz" | "paused" | "error";

export interface VoiceControls {
  lifecycle: VoiceLifecycle;
  /** Short text for people and screen readers, e.g. "Listening... speak now". */
  status: string;
  /** Speech recognition exists in this browser. */
  micSupported: boolean;
  handsFree: boolean;
  /** Start one spoken turn. Call only from a click or key press. */
  talk: () => void;
  stopListening: () => void;
  setHandsFree: (on: boolean) => void;
  submitText: (text: string) => void;
  cancel: () => void;
  /** What the recogniser has heard so far in this turn. */
  heard: string;
  error: string | null;
  /** Words waiting for the learner's check because the recogniser was unsure: show them editable, then submitText. */
  review?: string | null;
  /** Throw the reviewed words away. */
  discardReview?: () => void;
  /** Chirag's latest line, for a caption. */
  caption?: string | null;
  /** The question Chirag needs answered before he can act. */
  clarification?: string | null;
  /** An action waits for an answer ("yes", a missing detail). */
  pending?: boolean;
  cancelPending?: () => void;
  /** A neutral note, e.g. why hands-free stopped. */
  notice?: string | null;
}

export const cancelVoice = () => {
  if (micHooks.active()) return micHooks.cancel();
  if (speechBusy()) stopSpeaking();
  useVoice.getState().cancel();
};

export function useVoiceControls(): VoiceControls {
  const s = useVoice();
  const last = [...s.turns].reverse().find((t) => t.who === "chirag");
  // The world's own tutor is a wait the state machine does not own: it only changes what a quiet moment is called.
  const lifecycle: VoiceLifecycle = s.session?.busy && s.phase === "idle" ? "thinking" : s.phase;
  return {
    lifecycle,
    status: s.handsFree && lifecycle === "idle" ? "Hands-free is on" : STATUS_TEXT[lifecycle],
    micSupported: micSupported(),
    handsFree: s.handsFree,
    talk,
    stopListening,
    setHandsFree,
    submitText: (text) => s.submit(text, { method: s.review ? "browser_speech" : "typed" }),
    cancel: cancelVoice,
    heard: s.heard,
    error: s.micError ?? s.error,
    review: s.review ? s.text : null,
    discardReview: s.discard,
    caption: last?.text ?? null,
    clarification: s.clarification,
    pending: s.pendingAction !== null,
    cancelPending: s.cancelPending,
    notice: s.notice,
  };
}
