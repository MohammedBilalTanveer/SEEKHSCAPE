import { Mic, Square } from "lucide-react";
import { useEffect, useRef } from "react";
import { WisprApiSession } from "../../features/voice/wisprApiClient";
import type { VoiceState } from "../../features/voice/voiceTypes";

const ACTIVE: VoiceState[] = ["connecting", "requesting_permission", "recording", "transcribing"];

/** Rendered only when the backend reports the optional direct Wispr API as available. */
export function WisprApiMicControl({
  voiceState,
  setVoiceState,
  currentText,
  onTranscript,
}: {
  voiceState: VoiceState;
  setVoiceState: (s: VoiceState) => void;
  currentText: string;
  onTranscript: (text: string) => void;
}) {
  const session = useRef<WisprApiSession | null>(null);
  const base = useRef("");
  useEffect(() => () => session.current?.cancel(), []);

  const start = () => {
    base.current = currentText ? `${currentText.trimEnd()} ` : "";
    session.current = new WisprApiSession(
      {
        onState: (s) => setVoiceState(s),
        onTranscript: (text) => onTranscript(base.current + text),
      },
      { textBefore: currentText },
    );
    void session.current.start();
  };

  const recording = voiceState === "recording";
  const busy = ACTIVE.includes(voiceState) && !recording;
  return (
    <button
      type="button"
      className={recording ? "btn-danger" : "btn-secondary"}
      onClick={() => (recording ? session.current?.stop() : start())}
      disabled={busy}
      aria-pressed={recording}
    >
      {recording ? <Square size={14} aria-hidden /> : <Mic size={14} aria-hidden />}
      {recording ? "Stop recording" : "Speak (Wispr API)"}
    </button>
  );
}
