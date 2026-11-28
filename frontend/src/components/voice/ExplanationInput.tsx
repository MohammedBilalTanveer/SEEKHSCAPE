import { Send } from "lucide-react";
import { useRef } from "react";
import { VOICE_STATE_TEXT } from "../../features/voice/voiceTypes";
import { useExperimentStore } from "../../store/experimentStore";
import { DesktopWisprHelp } from "./DesktopWisprHelp";
import { WisprApiMicControl } from "./WisprApiMicControl";

/**
 * The common hand-off point for every input mode: a normal, focusable, editable textarea.
 * Wispr Flow (desktop) inserts dictated text into whichever field is focused, which fires
 * standard input events that React picks up via onChange.
 */
export function ExplanationInput() {
  const { config, explanation, setExplanation, voiceState, setVoiceState, submitExplanation, tutorStatus } = useExperimentStore();
  const field = useRef<HTMLTextAreaElement>(null);
  const voice = config?.voice;
  const shortcut = voice?.desktop_shortcut_label || "your configured Wispr Flow shortcut";
  const desktopHelp = voice?.desktop_instructions_enabled ?? true;
  const apiAvailable = voice?.direct_api_available ?? false;

  const onChange = (value: string) => {
    const jump = value.length - explanation.length;
    setExplanation(value);
    // A large single insertion (e.g. dictation or paste) is flagged for review. We do not claim its source.
    if (jump > 15) setVoiceState("transcript_ready");
  };

  const submit = () => {
    // Read the live DOM value too, in case an external tool inserted text without a React event.
    void submitExplanation(field.current?.value ?? explanation);
  };

  return (
    <div className="flex flex-col gap-2">
      {desktopHelp && <DesktopWisprHelp shortcutLabel={shortcut} onFocusField={() => field.current?.focus()} />}
      <label htmlFor="explanation" className="text-sm font-semibold text-slate-800">
        Explain your thinking
      </label>
      <p id="explanation-help" className="-mt-1 text-xs text-slate-600">
        {desktopHelp
          ? "Click this field, then use your Wispr Flow desktop shortcut to dictate. The transcript will appear here. You can also type."
          : "Type your explanation here."}
      </p>
      <textarea
        id="explanation"
        ref={field}
        rows={3}
        value={explanation}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => voiceState === "typed_ready" || voiceState === "desktop_instructions" ? setVoiceState(desktopHelp ? "awaiting_external_dictation" : "typed_ready") : undefined}
        onBlur={() => voiceState === "awaiting_external_dictation" && setVoiceState("typed_ready")}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) submit();
        }}
        aria-describedby="explanation-help voice-status"
        placeholder="Why does the bulb glow (or not)? What does the switch do?"
        className="w-full resize-y rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 shadow-inner focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
        maxLength={2000}
      />
      <p id="voice-status" className="text-xs text-slate-500" aria-live="polite">
        {VOICE_STATE_TEXT[voiceState]}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary" onClick={submit} disabled={tutorStatus === "loading" || !explanation.trim()}>
          <Send size={14} aria-hidden /> {tutorStatus === "loading" ? "Checking..." : "Submit explanation"}
        </button>
        {apiAvailable ? (
          <WisprApiMicControl voiceState={voiceState} setVoiceState={setVoiceState} currentText={explanation} onTranscript={setExplanation} />
        ) : (
          <span className="text-xs text-slate-400">Direct Wispr API voice: not configured (optional)</span>
        )}
      </div>
    </div>
  );
}
