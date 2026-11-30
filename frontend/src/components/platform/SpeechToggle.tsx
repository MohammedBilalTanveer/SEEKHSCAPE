import { Square, Volume2, VolumeX } from "lucide-react";
import { stopSpeaking, ttsSupported, useSpeechStore } from "../../features/voice/speech";

/** Global mute/stop control for Chirag's spoken voice. */
export function SpeechToggle({ compact = false }: { compact?: boolean }) {
  const { muted, speaking, setMuted } = useSpeechStore();
  if (!ttsSupported()) return null;
  return (
    <div className="flex items-center gap-1">
      {speaking && (
        <button className="btn-ghost px-2" onClick={stopSpeaking} aria-label={compact ? "Stop Chirag speaking" : undefined}>
          <Square size={14} aria-hidden /> {!compact && "Stop"}
        </button>
      )}
      <button
        className="btn-ghost px-2"
        onClick={() => setMuted(!muted)}
        aria-pressed={!muted}
        aria-label={compact ? (muted ? "Turn Chirag's voice on" : "Mute Chirag's voice") : undefined}
        title={muted ? "Chirag's voice is muted" : "Chirag speaks briefings and feedback aloud"}
      >
        {muted ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
        {!compact && (muted ? "Voice off" : "Voice on")}
      </button>
    </div>
  );
}
