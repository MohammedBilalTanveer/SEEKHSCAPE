/**
 * The single voice dock for the whole product (mounted once in AppRouter).
 * Voice-first: "Talk to Chirag" is the main control; typing and Wispr Flow desktop dictation use the slim field
 * beside it. Every input goes through the same conversation (useVoice.submit). Inside a world the dock sits at the
 * bottom centre; elsewhere (home, hubs) it is a "Talk to Chirag" button that opens the same dock.
 */
import { AlertCircle, Bot, Check, ChevronDown, ChevronUp, Gauge, Keyboard, Mic, RotateCcw, Send, Square, Trash2, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BRAND } from "../../config/brand";
import { useBrowserSpeech } from "../../features/voice/browserSpeech";
import { hasVoiceFor, stopSpeaking, ttsSupported, useSpeechStore } from "../../features/voice/speech";
import { useVoiceConfig, voiceSettings } from "../../features/voice/voiceConfig";
import { currentQuestion, localeOf, replay, useVoice, VOICE_LANGUAGES, type VoiceLanguage } from "../../features/voice/voiceSession";
import type { VoiceState } from "../../features/voice/voiceTypes";
import { useExploration } from "../../features/exploration/explorationStore";
import { DesktopWisprHelp } from "./DesktopWisprHelp";
import { WisprApiMicControl } from "./WisprApiMicControl";

const API_BUSY: VoiceState[] = ["connecting", "requesting_permission", "recording", "transcribing"];

const PROVIDER_LABEL: Record<string, string> = {
  configured: "OpenAI (configured)",
  used: "OpenAI",
  not_configured: "built-in lessons (AI service not configured)",
  missing_model: "built-in lessons (AI model not set)",
  disabled: "built-in lessons (AI service switched off)",
  rate_limited: "built-in lessons (AI limit reached, try later)",
};

export function SharedVoiceDock() {
  const s = useVoice();
  const config = useVoiceConfig((c) => c.config);
  const ensure = useVoiceConfig((c) => c.ensure);
  const { speaking, muted, setMuted, lastSpoken, slow, setSlow } = useSpeechStore();
  const companion = useExploration((e) => e.companion);
  const open = s.dockOpen;
  const setOpen = (v: boolean) => useVoice.setState({ dockOpen: v });
  const [globalOpen, setGlobalOpen] = useState(false);
  const [apiState, setApiState] = useState<VoiceState>("typed_ready");
  const [inserted, setInserted] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const mic = useBrowserSpeech((t) => s.setText(t, "browser_speech"), localeOf(s.language));
  const inWorld = s.session !== null;
  const visible = inWorld || globalOpen;
  const { desktopHelp, shortcut, apiAvailable } = voiceSettings(config);

  useEffect(() => {
    if (visible) ensure();
  }, [visible, ensure]);
  useEffect(() => {
    if (!inWorld && !globalOpen) stopSpeaking();
  }, [inWorld, globalOpen]);
  useEffect(() => {
    if (s.focusToken > 0) field.current?.focus();
  }, [s.focusToken]);
  useEffect(() => {
    if (open && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [open, s.turns]);
  // The microphone state is part of the one conversation state.
  useEffect(() => {
    if (mic.state === "listening") useVoice.setState({ phase: "listening" });
    else if (useVoice.getState().phase === "listening") useVoice.setState({ phase: useVoice.getState().text ? "reviewing" : "idle" });
  }, [mic.state]);

  if (!visible)
    return (
      <button
        className="fixed bottom-4 right-4 z-50 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-brand-blue px-5 text-sm font-semibold text-white shadow-lift transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan focus-visible:ring-offset-2"
        onClick={() => setGlobalOpen(true)}
        aria-label="Talk to Chirag"
      >
        <Mic size={18} aria-hidden /> Talk to {BRAND.companion}
      </button>
    );

  const question = currentQuestion(s);
  const busy = s.phase === "thinking" || Boolean(s.session?.busy);
  const error = s.session?.error ?? (s.phase === "error" ? s.error : null);
  const listening = mic.state === "listening" || apiState === "recording";
  const submit = () => {
    if (mic.state === "listening") mic.stop();
    setInserted(false);
    // Read the live DOM value too, in case a dictation tool inserted text without a React event.
    s.submit(field.current?.value ?? s.text);
  };
  const talk = () => {
    if (mic.state === "listening") return mic.stop();
    stopSpeaking(); // never talk over the student
    useVoice.setState({ inputMethod: "browser_speech" });
    mic.start(s.text);
  };
  const [status, dot] = busy
    ? ["Chirag is thinking...", "bg-amber-400"]
    : error
      ? ["Something went wrong", "bg-red-500"]
      : listening
        ? ["Listening... speak now", "bg-rose-500"]
        : API_BUSY.includes(apiState)
          ? ["Transcribing...", "bg-amber-400"]
          : speaking
            ? ["Chirag is speaking", "bg-sky-400"]
            : s.text
              ? ["Review, then send", "bg-emerald-400"]
              : ["Ready", "bg-emerald-400"];
  const last = [...s.turns].reverse().find((t) => t.who === "chirag");
  const caption = speaking || !question ? (last?.text ?? question) : question;
  const lang = VOICE_LANGUAGES.find((l) => l.id === s.language)!;
  const noVoice = s.language === "hi" && ttsSupported() && !hasVoiceFor("hi");

  return (
    <section
      aria-label="Voice dock: talk with Chirag by voice or typing"
      className={`pointer-events-none fixed z-50 flex p-2 sm:p-3 ${inWorld ? "inset-x-0 bottom-0 justify-center" : "bottom-0 right-0 w-full justify-end sm:w-auto"}`}
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <div className={`drawer pointer-events-auto w-full !bg-ink-950/95 ${inWorld ? "max-w-[760px]" : "sm:w-[440px]"}`}>
        {open && (
          <div className="flex max-h-[46vh] flex-col gap-3 overflow-y-auto border-b border-white/10 p-3">
            <ol ref={log} className="flex max-h-48 flex-col gap-1.5 overflow-y-auto text-sm" aria-label="Conversation with Chirag (captions)">
              {s.turns.length === 0 && <li className="text-ink-400">Everything Chirag says, and everything you say, is written here.</li>}
              {s.turns.map((t) => (
                <li key={t.id} className={t.who === "you" ? "max-w-[85%] self-end rounded-xl bg-world/40 px-3 py-1.5" : "max-w-[85%] self-start rounded-xl bg-white/10 px-3 py-1.5"}>
                  <span className="text-[11px] font-semibold text-world2">{t.who === "you" ? "You" : BRAND.companion}: </span>
                  {t.text}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="flex items-center gap-1">
                Language
                <select className="rounded border border-white/15 bg-ink-800 px-2 py-1" value={s.language} onChange={(e) => s.setLanguage(e.target.value as VoiceLanguage)}>
                  {VOICE_LANGUAGES.map((l) => (
                    <option key={l.id} value={l.id}>{l.label}</option>
                  ))}
                </select>
              </label>
              {lang.note && <span className="text-amber-200">{lang.note}</span>}
              {noVoice && <span className="text-amber-200">This device has no Hindi voice: replies are shown as captions.</span>}
              <button className="btn-shell px-2 py-1 text-xs" onClick={() => setSlow(!slow)} aria-pressed={slow}>
                <Gauge size={13} aria-hidden /> {slow ? "Slower speech: on" : "Slower speech: off"}
              </button>
              {inWorld && (
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={companion} onChange={() => useExploration.getState().setPref({ companion: !companion })} /> Show flying Chirag
                </label>
              )}
              <button className="btn-shell px-2 py-1 text-xs" onClick={s.clearConversation}>
                <Trash2 size={13} aria-hidden /> Clear conversation
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {apiAvailable ? (
                <WisprApiMicControl voiceState={apiState} setVoiceState={setApiState} currentText={s.text} onTranscript={(t) => s.setText(t, "wispr_api")} />
              ) : (
                <span className="text-ink-400">Direct Wispr API voice: not configured (optional)</span>
              )}
              <span className="text-ink-400">Answers to general questions: {PROVIDER_LABEL[s.providerStatus ?? config?.conversation?.openai ?? "not_configured"] ?? "built-in lessons"}.</span>
            </div>
            {desktopHelp && <DesktopWisprHelp shortcutLabel={shortcut} onFocusField={() => field.current?.focus()} />}
            <p className="text-[11px] text-ink-400">
              {mic.supported
                ? "Talk to Chirag uses your browser's speech recognition, only after you press it; some browsers send audio to their own service. This site stores no audio."
                : "This browser has no speech recognition. Type, or dictate with the Wispr Flow desktop app."}{" "}
              Your words are sent to this site's server to answer you{config?.conversation?.openai === "configured" ? ", and general questions are passed to OpenAI" : ""}
              {config?.tutor?.provider === "gemini" ? ", and Electricity Lab explanations to Google Gemini" : ""}. Never share personal details.
            </p>
          </div>
        )}

        {/* caption row */}
        <div className="flex items-start gap-2 px-3 pt-2">
          <span className={`relative mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-world text-white ${speaking || busy ? "ring-2 ring-world2" : ""}`} aria-hidden>
            <Bot size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-400" role="status" aria-live="polite">
              <span className={`h-2 w-2 rounded-full ${dot} ${listening ? "animate-pulse" : ""}`} aria-hidden /> {status}
            </p>
            <p className={`text-sm text-warm ${open ? "" : "line-clamp-2"}`} aria-live="polite">
              <span className="font-semibold text-world2">{BRAND.companion}{question && caption === question ? " asks" : ""}: </span>
              {caption ?? (inWorld ? "Explore, then tell me what you found." : "Ask me anything, or say \"take me inside the Great Pyramid\".")}
            </p>
          </div>
          <div className="flex shrink-0 items-center text-warm">
            <button className="tool-btn h-8 w-8" onClick={replay} disabled={!lastSpoken || !ttsSupported()} aria-label="Replay Chirag's last message">
              <RotateCcw size={15} aria-hidden />
            </button>
            {speaking && (
              <button className="tool-btn h-8 w-8" onClick={stopSpeaking} aria-label="Stop Chirag speaking">
                <Square size={15} aria-hidden />
              </button>
            )}
            <button className="tool-btn h-8 w-8" onClick={() => setMuted(!muted)} aria-pressed={!muted} aria-label={muted ? "Turn Chirag's voice on" : "Mute Chirag's voice"}>
              {muted ? <VolumeX size={15} aria-hidden /> : <Volume2 size={15} aria-hidden />}
            </button>
            <button className="tool-btn h-8 w-8" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Hide conversation and voice options" : "Show conversation and voice options"}>
              {open ? <ChevronDown size={16} aria-hidden /> : <ChevronUp size={16} aria-hidden />}
            </button>
            {!inWorld && (
              <button className="tool-btn h-8 w-8" onClick={() => (setGlobalOpen(false), mic.stop())} aria-label="Close the voice dock">
                <X size={15} aria-hidden />
              </button>
            )}
          </div>
        </div>

        {/* confirmations, clarifications, "send as answer" */}
        {(s.pendingAction || s.options.length > 0 || s.answerInstead) && (
          <div className="flex flex-wrap gap-1.5 px-3 pt-2">
            {s.pendingAction && (
              <>
                <button className="chip chip-on" onClick={() => s.submit("yes")}>
                  <Check size={13} aria-hidden /> Yes
                </button>
                <button className="chip chip-off" onClick={() => s.submit("no")}>
                  No
                </button>
              </>
            )}
            {s.options.map((o) => (
              <button key={o.topic_id} className="chip chip-off" onClick={() => s.submit(`Take me to ${o.title}`)}>
                {o.title}
              </button>
            ))}
            {s.answerInstead && (
              <button className="chip chip-off" onClick={s.sendAsAnswer} title="Send what you said to the mission's tutor as your explanation">
                Send that as my answer instead
              </button>
            )}
          </div>
        )}

        {/* input row: the microphone first */}
        <div className="flex items-end gap-2 px-3 pb-2 pt-2">
          {mic.supported && (
            <button
              type="button"
              className={`inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold text-white shadow transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${listening ? "bg-rose-600" : "bg-world hover:brightness-110"}`}
              onClick={talk}
              disabled={busy}
              aria-pressed={mic.state === "listening"}
              aria-label={mic.state === "listening" ? "Stop listening" : "Talk to Chirag"}
            >
              <span className="relative grid place-items-center">
                {listening && <span className="absolute h-7 w-7 animate-ping rounded-full bg-white/30 motion-reduce:hidden" aria-hidden />}
                {listening ? <Square size={16} aria-hidden /> : <Mic size={18} aria-hidden />}
              </span>
              <span className={inWorld ? "hidden sm:inline" : ""}>{listening ? "Stop" : "Talk to Chirag"}</span>
            </button>
          )}
          <label htmlFor="chirag-answer" className="sr-only">
            Your answer to Chirag
          </label>
          <textarea
            id="chirag-answer"
            ref={field}
            rows={1}
            value={s.text}
            disabled={busy && !s.text}
            onChange={(e) => {
              // A large single insertion (dictation or paste) is flagged for review. The source is not claimed.
              const big = e.target.value.length - s.text.length > 15 && mic.state !== "listening";
              setInserted(big ? true : inserted && e.target.value !== "");
              s.setText(e.target.value, big ? "wispr_desktop" : "typed");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit();
              } else if (e.key === "Escape") field.current?.blur();
            }}
            placeholder={mic.supported ? "Or type / dictate here" : "Type, or dictate with Wispr Flow"}
            title="Type here, or click and dictate with your Wispr Flow desktop shortcut"
            maxLength={1000}
            className={`min-w-0 flex-1 resize-none rounded-lg border border-white/15 bg-white/95 px-3 py-2 text-sm text-slate-900 transition-[height] focus:outline-none focus:ring-2 focus:ring-world2 ${s.text ? "max-h-28 min-h-[44px]" : "h-11 overflow-hidden"}`}
          />
          {!mic.supported && (
            <span className="hidden h-11 items-center text-ink-400 sm:flex" title="Typing and dictation">
              <Keyboard size={16} aria-hidden />
            </span>
          )}
          {s.text && mic.state !== "listening" && s.inputMethod === "browser_speech" && (
            <button type="button" className="tool-btn h-11 w-11 shrink-0" onClick={() => (s.setText(""), talk())} aria-label="Try again: clear and listen again">
              <RotateCcw size={16} aria-hidden />
            </button>
          )}
          {s.phase === "thinking" && (
            <button type="button" className="btn-shell h-11 shrink-0" onClick={s.cancel}>
              Cancel
            </button>
          )}
          <button type="button" className="btn-world h-11 shrink-0" onClick={submit} disabled={busy || !s.text.trim()} aria-label={busy ? "Chirag is thinking" : "Send to Chirag"}>
            <Send size={15} aria-hidden /> <span className="hidden sm:inline">{busy ? "Thinking..." : "Send"}</span>
          </button>
        </div>
        {(error || mic.error || inserted) && (
          <p className="flex items-center gap-1 px-3 pb-2 text-xs text-amber-200" role={error || mic.error ? "alert" : "status"}>
            <AlertCircle size={13} className="shrink-0" aria-hidden />
            {error ? `${error.replace(/ Your words are safe.*$/, "")} Your words are safe: try again in a moment.` : mic.error ?? "New text added. Review and edit it before sending."}
          </p>
        )}
      </div>
    </section>
  );
}
