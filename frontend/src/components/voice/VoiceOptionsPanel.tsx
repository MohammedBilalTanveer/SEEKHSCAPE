/** The dock's overflow: conversation history, replay, slower, mute, language, hands-free and Wispr help. Collapsed by default. */
import { Gauge, Radio, RotateCcw, Trash2, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, type RefObject } from "react";
import { BRAND } from "../../config/brand";
import { useExploration } from "../../features/exploration/explorationStore";
import { LAYER_LABEL, languageInfo, STATUS_LABEL, VOICE_LANGUAGES, type HinglishLocale, type Layer, type VoiceLanguage } from "../../features/voice/languages";
import { micSupported, setHandsFree } from "../../features/voice/recogniser";
import { hasVoiceFor, ttsSupported, useSpeechStore } from "../../features/voice/speech";
import { useVoiceConfig, voiceSettings } from "../../features/voice/voiceConfig";
import { replay, useVoice } from "../../features/voice/voiceSession";
import { DesktopWisprHelp } from "./DesktopWisprHelp";
import { WisprApiMicControl } from "./WisprApiMicControl";

const PROVIDER_LABEL: Record<string, string> = {
  configured: "OpenAI (configured)",
  used: "OpenAI",
  not_configured: "built-in lessons (AI service not configured)",
  missing_model: "built-in lessons (AI model not set)",
  disabled: "built-in lessons (AI service switched off)",
  rate_limited: "built-in lessons (AI limit reached, try later)",
};
const BTN = "btn-shell min-h-[44px] px-2 py-1 text-xs";

function LanguageStatus({ id }: { id: VoiceLanguage }) {
  const info = languageInfo(id);
  if (!info) return <p className="text-ink-400">Auto: I listen in your browser&apos;s language (or Indian English) and reply in the script you use. Choose a language to fix it.</p>;
  const device = !ttsSupported() ? "no speech output in this browser" : hasVoiceFor(id) ? "" : `no ${info.english} voice on this device, captions only`;
  return (
    <p className="text-amber-200" data-testid="language-status">
      {info.english}: {(Object.keys(LAYER_LABEL) as Layer[]).map((l) => `${LAYER_LABEL[l]} ${STATUS_LABEL[info.status[l]]}${l === "tts" && device ? ` (${device})` : ""}`).join(", ")}.
    </p>
  );
}

export function VoiceOptionsPanel({ inWorld, field, onClose }: { inWorld: boolean; field: RefObject<HTMLTextAreaElement>; onClose: () => void }) {
  const s = useVoice();
  const config = useVoiceConfig((c) => c.config);
  const { muted, setMuted, lastSpoken, slow, setSlow } = useSpeechStore();
  const companion = useExploration((e) => e.companion);
  const { desktopHelp, shortcut, apiAvailable } = voiceSettings(config);
  const panel = useRef<HTMLDivElement>(null);
  const log = useRef<HTMLOListElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [s.turns]);

  return (
    // Escape anywhere inside closes the panel, as in every other panel of the product.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={panel}
      role="group"
      aria-label="Conversation and voice options"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onClose();
      }}
      className="flex max-h-[46vh] flex-col gap-3 overflow-y-auto border-b border-white/10 p-3 focus:outline-none"
    >
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be reachable by keyboard */}
      <ol ref={log} tabIndex={0} className="flex max-h-48 shrink-0 flex-col gap-1.5 overflow-y-auto text-sm" aria-label="Conversation with Chirag (captions)">
        {s.turns.length === 0 && <li className="text-ink-400">Everything Chirag says, and everything you say, is written here.</li>}
        {s.turns.map((t) => (
          <li key={t.id} className={t.who === "you" ? "max-w-[85%] self-end rounded-xl bg-world/40 px-3 py-1.5" : "max-w-[85%] self-start rounded-xl bg-white/10 px-3 py-1.5"}>
            <span className="text-[11px] font-semibold text-world2">{t.who === "you" ? "You" : BRAND.companion}: </span>
            {t.text}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button className={BTN} onClick={replay} disabled={!lastSpoken || !ttsSupported()} aria-label="Replay Chirag's last message">
          <RotateCcw size={13} aria-hidden /> Replay
        </button>
        <button className={BTN} onClick={() => setSlow(!slow)} aria-pressed={slow}>
          <Gauge size={13} aria-hidden /> {slow ? "Slower speech: on" : "Slower speech: off"}
        </button>
        <button className={BTN} onClick={() => setMuted(!muted)} aria-label={muted ? "Voice: off. Turn Chirag's voice on" : "Voice: on. Mute Chirag's voice"}>
          {muted ? <VolumeX size={13} aria-hidden /> : <Volume2 size={13} aria-hidden />} {muted ? "Voice: off" : "Voice: on"}
        </button>
        {micSupported() && (
          <button className={BTN} onClick={() => setHandsFree(!s.handsFree)} aria-pressed={s.handsFree}>
            <Radio size={13} aria-hidden /> {s.handsFree ? "Hands-free: on" : "Hands-free: off"}
          </button>
        )}
        <button className={BTN} onClick={s.clearConversation}>
          <Trash2 size={13} aria-hidden /> Clear conversation
        </button>
      </div>
      <div className="flex flex-col gap-1 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-h-[44px] items-center gap-1">
            Language
            <select className="min-h-[44px] rounded border border-white/15 bg-ink-800 px-2 py-1" value={s.language} onChange={(e) => s.setLanguage(e.target.value as VoiceLanguage)}>
              <option value="auto">Auto</option>
              {VOICE_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id} lang={l.id === "hinglish" ? "hi-Latn" : l.id}>{l.name}</option>
              ))}
            </select>
          </label>
          {s.language === "hinglish" && (
            <label className="flex min-h-[44px] items-center gap-1">
              Listen as
              <select className="min-h-[44px] rounded border border-white/15 bg-ink-800 px-2 py-1" value={s.hinglishLocale} onChange={(e) => s.setHinglishLocale(e.target.value as HinglishLocale)}>
                <option value="hi-IN">Hindi speech</option>
                <option value="en-IN">Indian English speech</option>
              </select>
            </label>
          )}
          {inWorld && (
            <label className="flex min-h-[44px] items-center gap-1">
              <input type="checkbox" className="h-6 w-6" checked={companion} onChange={() => useExploration.getState().setPref({ companion: !companion })} /> Show flying Chirag
            </label>
          )}
        </div>
        <LanguageStatus id={s.language} />
      </div>
      {micSupported() && <p className="text-[11px] text-ink-400">Hands-free listens again after each reply. It is off whenever you open the site, stops when the page is hidden or after two quiet turns, and Escape stops it at any time.</p>}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {apiAvailable ? <WisprApiMicControl /> : <span className="text-ink-400">Direct Wispr API voice: not configured (optional)</span>}
        <span className="text-ink-400">Answers to general questions: {PROVIDER_LABEL[s.providerStatus ?? config?.conversation?.openai ?? "not_configured"] ?? "built-in lessons"}.</span>
      </div>
      {desktopHelp && <DesktopWisprHelp shortcutLabel={shortcut} onFocusField={() => field.current?.focus()} />}
      <p className="text-[11px] text-ink-400">
        {micSupported()
          ? "Talk to Chirag uses your browser's speech recognition, only after you press it; some browsers send audio to their own service. This site stores no audio. What you say is sent when you stop speaking; unclear words are shown to you first."
          : "This browser has no speech recognition. Type, or dictate with the Wispr Flow desktop app."}{" "}
        Your words are sent to this site&apos;s server to answer you{config?.conversation?.openai === "configured" ? ", and general questions are passed to OpenAI" : ""}
        {config?.tutor?.provider === "gemini" ? ", and Electricity Lab explanations to Google Gemini" : ""}. {config?.voice?.natural_voice ? "Chirag's voice is generated by AI: the words Chirag says are sent to OpenAI to be spoken." : "Chirag's voice is your browser's own."} Never share personal details.
      </p>
    </div>
  );
}
