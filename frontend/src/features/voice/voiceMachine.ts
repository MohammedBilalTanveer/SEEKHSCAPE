/**
 * The one voice state machine. Every change of `useVoice.phase` goes through `canGo`, so an illegal change
 * (for example starting to speak while the microphone is open) is refused instead of happening by accident.
 */
import type { VoiceLifecycle } from "./voiceControls";

/** Nothing is in progress: the learner may act, and Chirag may speak. */
export const RESTING: readonly VoiceLifecycle[] = ["idle", "guiding", "awaiting_confirmation", "quiz", "paused"];
/** The microphone is open or about to open, or its last words are still being turned into text. */
export const MIC_STATES: readonly VoiceLifecycle[] = ["requesting_permission", "listening", "transcribing"];

const FROM_REST: VoiceLifecycle[] = ["requesting_permission", "reviewing", "understanding", "navigating", "executing", "speaking", "error"];

const NEXT: Record<VoiceLifecycle, readonly VoiceLifecycle[]> = {
  idle: FROM_REST,
  guiding: FROM_REST,
  awaiting_confirmation: FROM_REST,
  quiz: FROM_REST,
  paused: FROM_REST,
  requesting_permission: ["listening", "transcribing", "reviewing", "error"],
  listening: ["transcribing", "reviewing", "understanding", "error"],
  transcribing: ["reviewing", "understanding", "error"],
  reviewing: ["requesting_permission", "understanding", "executing", "navigating", "speaking", "error"],
  understanding: ["thinking", "reviewing", "error"],
  thinking: ["understanding", "reviewing", "navigating", "executing", "error"],
  navigating: ["executing", "speaking", "reviewing", "understanding", "requesting_permission", "error"],
  executing: ["navigating", "speaking", "reviewing", "error"],
  speaking: ["requesting_permission", "reviewing", "understanding", "navigating", "executing", "error"],
  error: ["requesting_permission", "reviewing", "understanding", "navigating", "executing", "speaking"],
};

/** Staying put is always allowed, and every state can be left for a resting one (cancel, finish, leave the page). */
export const canGo = (from: VoiceLifecycle, to: VoiceLifecycle) => from === to || RESTING.includes(to) || NEXT[from].includes(to);

export const STATUS_TEXT: Record<VoiceLifecycle, string> = {
  idle: "Ready",
  requesting_permission: "Waiting for the microphone...",
  listening: "Listening... speak now",
  transcribing: "Writing down what you said...",
  reviewing: "Review, then send",
  understanding: "Understanding...",
  navigating: "Going there...",
  guiding: "Guiding you",
  executing: "Doing it...",
  awaiting_confirmation: "Waiting for your answer",
  thinking: "Chirag is thinking...",
  speaking: "Chirag is speaking",
  quiz: "Quiz: answer by voice or tap",
  paused: "Tour paused",
  error: "Something went wrong",
};

/** The learner is in the middle of something, so an automatic tour must wait (Chirag's own narration and leading do not count). */
export const learnerBusy = (phase: VoiceLifecycle) => !["idle", "guiding", "speaking", "paused"].includes(phase);
