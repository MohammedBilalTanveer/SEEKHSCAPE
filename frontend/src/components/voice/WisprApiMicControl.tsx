import { Mic, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { claimMic, releaseMic } from "../../features/voice/recogniser";
import { WisprApiSession } from "../../features/voice/wisprApiClient";
import { useVoice } from "../../features/voice/voiceSession";
import { VOICE_STATE_TEXT, type VoiceState } from "../../features/voice/voiceTypes";

const ACTIVE: VoiceState[] = ["connecting", "requesting_permission", "recording", "transcribing"];

/** Rendered only when the backend reports the optional direct Wispr API as available. */
export function WisprApiMicControl() {
  const [state, setState] = useState<VoiceState>("typed_ready");
  const session = useRef<WisprApiSession | null>(null);
  const owner = useRef({
    cancel: () => {
      session.current?.cancel();
      releaseMic(owner.current);
      setState("typed_ready");
    },
  });
  useEffect(() => {
    const mine = owner.current;
    return () => mine.cancel();
  }, []);

  const start = () => {
    const before = useVoice.getState().text;
    if (useVoice.getState().session?.busy || !claimMic(owner.current)) return;
    const full = (t: string) => (before ? `${before.trimEnd()} ${t}` : t);
    session.current = new WisprApiSession(
      {
        onState: (next, detail) => {
          setState(next);
          const v = useVoice.getState();
          if (next === "recording") v.go("listening");
          else if (next === "transcribing") v.go("transcribing");
          else if (!ACTIVE.includes(next)) {
            releaseMic(owner.current);
            if (next === "error") v.fail(`${detail ?? VOICE_STATE_TEXT.error}`, "mic");
            else if (next === "api_not_configured") v.fail(VOICE_STATE_TEXT.api_not_configured, "mic");
          }
        },
        onTranscript: (text, final) => {
          useVoice.setState({ heard: text });
          if (!final) return;
          releaseMic(owner.current);
          // A finished dictation is sent by itself, unless it was added to something already typed.
          if (before.trim()) useVoice.getState().setText(full(text), "wispr_api");
          else useVoice.getState().submit(text, { method: "wispr_api" });
        },
      },
      { textBefore: before },
    );
    void session.current.start();
  };

  const recording = state === "recording";
  const busy = ACTIVE.includes(state) && !recording;
  return (
    <button type="button" className={`min-h-[44px] ${recording ? "btn-danger" : "btn-secondary"}`} onClick={() => (recording ? session.current?.stop() : start())} disabled={busy} aria-pressed={recording}>
      {recording ? <Square size={14} aria-hidden /> : <Mic size={14} aria-hidden />}
      {recording ? "Stop recording" : "Speak (Wispr API)"}
    </button>
  );
}
