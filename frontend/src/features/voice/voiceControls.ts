/**
 * FROZEN CONTRACT: the only interface other parts of the app (the home page's welcome panel, quizzes) use to reach
 * the voice system. There is one microphone, one conversation and one Chirag; this hook never creates another.
 */
import { useVoice } from "./voiceSession";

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
}

/** Placeholder until the voice workstream lands: typing works, the microphone is reported as unsupported. */
export function useVoiceControls(): VoiceControls {
  const s = useVoice();
  return {
    lifecycle: s.phase === "thinking" ? "thinking" : s.phase,
    status: "Ready",
    micSupported: false,
    handsFree: false,
    talk: () => undefined,
    stopListening: () => undefined,
    setHandsFree: () => undefined,
    submitText: (text) => s.submit(text),
    cancel: s.cancel,
    heard: s.text,
    error: s.error,
  };
}
