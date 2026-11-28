import { Keyboard, Mic, MonitorSpeaker, Radio, Send, Square } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useBrowserSpeech } from "../../features/voice/browserSpeech";
import { useVoiceConfig, voiceSettings } from "../../features/voice/voiceConfig";
import { VOICE_STATE_TEXT, type VoiceState } from "../../features/voice/voiceTypes";
import { DesktopWisprHelp } from "./DesktopWisprHelp";
import { WisprApiMicControl } from "./WisprApiMicControl";

export type VoiceMode = "desktop" | "browser" | "api" | "typed";

export interface VoicePanelProps {
  value: string;
  onChange: (text: string) => void;
  onSubmit: (text: string) => void;
  busy?: boolean;
  /** Question Chirag is asking right now (prediction / follow-up). */
  prompt?: string | null;
  label?: string;
  placeholder?: string;
  submitLabel?: string;
  voiceState?: VoiceState;
  setVoiceState?: (s: VoiceState) => void;
  /** Bumping this number focuses the field (e.g. "Answer Chirag"). */
  focusToken?: number;
}

/**
 * Shared voice-first explanation panel used by every subject.
 * All modes write into the same editable field; the student always reviews and submits.
 * Desktop Wispr mode is instruction-only: the page never claims to detect or control the app.
 */
export function VoicePanel({
  value,
  onChange,
  onSubmit,
  busy = false,
  prompt,
  label = "Explain your thinking",
  placeholder = "Speak or type your explanation...",
  submitLabel = "Submit explanation",
  voiceState: externalState,
  setVoiceState: externalSet,
  focusToken = 0,
}: VoicePanelProps) {
  const config = useVoiceConfig((s) => s.config);
  const ensure = useVoiceConfig((s) => s.ensure);
  useEffect(() => ensure(), [ensure]);
  const { desktopHelp, shortcut, apiAvailable } = voiceSettings(config);

  const [localState, setLocalState] = useState<VoiceState>("typed_ready");
  const voiceState = externalState ?? localState;
  const setVoiceState = externalSet ?? setLocalState;
  const [mode, setMode] = useState<VoiceMode>(desktopHelp ? "desktop" : "typed");
  const field = useRef<HTMLTextAreaElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const ids = useId();
  const mic = useBrowserSpeech((text) => onChange(text));

  useEffect(() => {
    if (focusToken > 0) field.current?.focus();
  }, [focusToken]);

  const handleChange = (next: string) => {
    const jump = next.length - valueRef.current.length;
    onChange(next);
    // A large single insertion (dictation or paste) is flagged for review. The source is not claimed.
    if (jump > 15 && mic.state !== "listening") setVoiceState("transcript_ready");
  };

  const submit = () => {
    if (mic.state === "listening") mic.stop();
    // Read the live DOM value too, in case an external tool inserted text without a React event.
    onSubmit(field.current?.value ?? value);
  };

  const modes: { id: VoiceMode; label: string; icon: typeof Mic; show: boolean }[] = [
    { id: "desktop", label: "Wispr Flow (desktop)", icon: MonitorSpeaker, show: desktopHelp },
    { id: "browser", label: "Browser mic", icon: Mic, show: mic.supported },
    { id: "api", label: "Wispr API", icon: Radio, show: apiAvailable },
    { id: "typed", label: "Type", icon: Keyboard, show: true },
  ];

  const statusText =
    mode === "browser"
      ? mic.state === "listening"
        ? "Listening through your browser microphone... click Stop when you finish."
        : mic.error ?? "Click Speak, allow the microphone, then talk. Words appear in the box."
      : VOICE_STATE_TEXT[voiceState];

  return (
    <div className="flex flex-col gap-2">
      {prompt && (
        <p className="rounded-lg border-l-4 border-blue-500 bg-blue-50 px-3 py-2 text-sm text-blue-900" aria-live="polite">
          <span className="font-semibold">Chirag asks: </span>
          {prompt}
        </p>
      )}
      <div role="radiogroup" aria-label="Voice input mode" className="flex flex-wrap gap-1">
        {modes
          .filter((m) => m.show)
          .map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              onClick={() => {
                if (mic.state === "listening") mic.stop();
                setMode(m.id);
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                mode === m.id ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <m.icon size={12} aria-hidden /> {m.label}
            </button>
          ))}
      </div>

      {mode === "desktop" && <DesktopWisprHelp shortcutLabel={shortcut} onFocusField={() => field.current?.focus()} />}
      {mode === "browser" && (
        <p className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">
          Uses your browser's built-in speech recognition (English, India). Availability and accuracy vary by browser; some browsers send audio to their own
          speech service. Nothing is recorded by {""}this site.
        </p>
      )}

      <label htmlFor={`${ids}-field`} className="text-sm font-semibold text-slate-800">
        {label}
      </label>
      <p id={`${ids}-help`} className="-mt-1 text-xs text-slate-600">
        {mode === "desktop"
          ? "Click this field, then use your Wispr Flow desktop shortcut to dictate. The transcript will appear here. You can also type."
          : mode === "browser"
            ? "Your words appear here as you speak. Review and edit before submitting."
            : "Type your explanation here."}
      </p>
      <textarea
        id={`${ids}-field`}
        ref={field}
        rows={3}
        value={value}
        onChange={(e) => handleChange(e.target.value)}
        onFocus={() => (voiceState === "typed_ready" || voiceState === "desktop_instructions") && mode === "desktop" && setVoiceState("awaiting_external_dictation")}
        onBlur={() => voiceState === "awaiting_external_dictation" && setVoiceState("typed_ready")}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
        }}
        aria-describedby={`${ids}-help ${ids}-status`}
        placeholder={placeholder}
        className="w-full resize-y rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 shadow-inner focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
        maxLength={2000}
      />
      <p id={`${ids}-status`} className="text-xs text-slate-500" aria-live="polite">
        {statusText}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={submit} disabled={busy || !value.trim()}>
          <Send size={14} aria-hidden /> {busy ? "Checking..." : submitLabel}
        </button>
        {mode === "browser" &&
          (mic.state === "listening" ? (
            <button type="button" className="btn-danger" onClick={mic.stop} aria-pressed="true">
              <Square size={14} aria-hidden /> Stop
            </button>
          ) : (
            <button type="button" className="btn-secondary" onClick={() => mic.start(value)}>
              <Mic size={14} aria-hidden /> Speak
            </button>
          ))}
        {mode === "api" && apiAvailable && (
          <WisprApiMicControl voiceState={voiceState} setVoiceState={setVoiceState} currentText={value} onTranscript={onChange} />
        )}
        {!apiAvailable && <span className="text-xs text-slate-400">Direct Wispr API voice: not configured (optional)</span>}
      </div>
    </div>
  );
}
