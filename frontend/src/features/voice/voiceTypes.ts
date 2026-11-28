/**
 * Voice input states.
 *  - Desktop Wispr Flow: the installed app inserts text into the focused textarea.
 *    The page never detects, launches or listens for the app or its hotkey.
 *  - Direct Wispr API: optional, browser microphone + WebSocket, only when the backend
 *    reports direct_api_available.
 *  - Typed: always available.
 */
export type VoiceState =
  | "typed_ready"
  | "desktop_instructions"
  | "awaiting_external_dictation"
  | "api_not_configured"
  | "requesting_permission"
  | "connecting"
  | "recording"
  | "transcribing"
  | "transcript_ready"
  | "error";

export const VOICE_STATE_TEXT: Record<VoiceState, string> = {
  typed_ready: "Type your explanation, or dictate into the box.",
  desktop_instructions: "Use Wispr Flow on this computer, or type.",
  awaiting_external_dictation: "Field focused. If you use Wispr Flow, hold your shortcut and speak now.",
  api_not_configured: "Direct Wispr API voice is not configured on this server.",
  requesting_permission: "Waiting for microphone permission...",
  connecting: "Connecting to Wispr voice service...",
  recording: "Recording... click Stop when you are done.",
  transcribing: "Transcribing your speech...",
  transcript_ready: "New text added. Review and edit it before submitting.",
  error: "Voice input had a problem. Your text is safe, and you can keep typing.",
};
