/**
 * Chirag's spoken output: the natural voice of our server when it is available, otherwise the best voice of the browser. Optional: every spoken line is also shown as text
 * (captions), speech can be muted, stopped or slowed at any time, and nothing breaks if the browser has no TTS.
 * One utterance at a time: a new line cancels the previous one, so Chirag never talks over himself.
 */
import { create } from "zustand";
import type { ReplyLanguage } from "../../api/types";
import { scriptLanguage } from "./languages";
import { natural, naturalReady, pieces, speakNaturally, type NaturalRun } from "./naturalVoice";

const KEY = "seekhscape.speech.v1";
const RATE_KEY = "seekhscape.speech.rate.v1";

const read = (key: string, fallback: string) => {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* preferences are optional */
  }
};

/** Voices that may read each reply language, best first. A language is never read by another language's voice. */
const VOICES: Record<string, string[]> = { en: ["en-IN", "en"], hi: ["hi-IN", "hi"], hinglish: ["en-IN", "hi-IN", "hi"], kn: ["kn-IN", "kn"], ta: ["ta-IN", "ta"], te: ["te-IN", "te"] };

interface SpeechState {
  muted: boolean;
  speaking: boolean;
  lastSpoken: string;
  lastLang: string;
  slow: boolean;
  /** The last line could not be spoken because this device has no voice for this language (captions show it). */
  missingVoice: string | null;
  setMuted: (muted: boolean) => void;
  setSlow: (slow: boolean) => void;
}

export const useSpeechStore = create<SpeechState>((set) => ({
  muted: read(KEY, "on") === "muted",
  speaking: false,
  lastSpoken: "",
  lastLang: "en",
  slow: read(RATE_KEY, "normal") === "slow",
  missingVoice: null,
  setMuted: (muted) => {
    write(KEY, muted ? "muted" : "on");
    if (muted) stopSpeaking();
    set({ muted });
  },
  setSlow: (slow) => {
    write(RATE_KEY, slow ? "slow" : "normal");
    set({ slow });
  },
}));

const browserTts = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/** Some way to speak exists: the server's voice, or the browser's. */
export const ttsSupported = () => natural.available || browserTts();

const tag = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-").toLowerCase();
function voiceFor(lang: string, voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | undefined {
  for (const want of (VOICES[lang] ?? [lang]).map((w) => w.toLowerCase())) {
    const fit = voices.filter((x) => tag(x) === want || tag(x).startsWith(`${want}-`));
    const v = best(fit);
    if (!v) continue;
    // A lifelike voice of another English accent is easier to listen to than a robotic Indian one.
    if (lang === "en" && quality(v) === 0) {
      const better = best(voices.filter((x) => tag(x).startsWith("en")));
      if (better && quality(better) > 0) return better;
    }
    return v;
  }
  return undefined;
}

/** Lifelike voices say so in their names. The old ones on Windows (Heera, Ravi, David, Zira) and eSpeak sound robotic. */
const quality = (v: SpeechSynthesisVoice) => (/natural|neural/i.test(v.name ?? "") ? 3 : /premium|enhanced|siri/i.test(v.name ?? "") ? 2 : /google/i.test(v.name ?? "") ? 1 : /espeak/i.test(v.name ?? "") ? -1 : 0);
const best = (voices: SpeechSynthesisVoice[]) => voices.reduce<SpeechSynthesisVoice | undefined>((a, b) => (!a || quality(b) > quality(a) ? b : a), undefined);

/** Is there an installed voice for this language? (Indian-language voices are not on every device.) */
export const hasVoiceFor = (lang: string): boolean => natural.available || (browserTts() && voiceFor(lang, window.speechSynthesis.getVoices()) !== undefined);

/** The microphone decides whether Chirag may speak now; a refused line is still captioned. */
export const speechGate: { mayStart: (force: boolean) => boolean } = { mayStart: () => true };

/** Only the newest line may change `speaking`: browsers report the end of a cancelled line late. */
let line = 0;
let queuedAt = 0;
/** The natural voice is loading or playing. */
let run: NaturalRun | null = null;
/** Speaking, or about to (the browser needs a moment between speak() and the first sound). */
export const speechBusy = () => useSpeechStore.getState().speaking || run !== null || (queuedAt > 0 && Date.now() - queuedAt < 1500);

export function stopSpeaking() {
  line++;
  queuedAt = 0;
  run?.stop();
  run = null;
  if (browserTts()) window.speechSynthesis.cancel();
  useSpeechStore.setState({ speaking: false });
}

/** Speak a line as Chirag. `force` speaks even when muted (explicit "Replay" button). `lang` is the reply language. */
export function speak(text: string, opts: { force?: boolean; lang?: string } = {}) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return;
  // The words decide: English lesson text inside a Hindi reply is read by an English voice, never by a Hindi one.
  const lang = scriptLanguage(clean) ?? (opts.lang === "hinglish" ? "hinglish" : "en");
  useSpeechStore.setState({ lastSpoken: clean, lastLang: lang, missingVoice: null });
  if (!ttsSupported() || (useSpeechStore.getState().muted && !opts.force)) return;
  if (!speechGate.mayStart(Boolean(opts.force))) return;
  stopSpeaking();
  const mine = line;
  if (!naturalReady()) return speakInBrowser(clean, lang, mine, Boolean(opts.force));
  const done = (patch: { speaking: boolean }) => {
    run = null;
    useSpeechStore.setState(patch);
  };
  run = speakNaturally(clean, lang as ReplyLanguage, () => (useSpeechStore.getState().slow ? 0.85 : 1), {
    start: () => mine === line && useSpeechStore.setState({ speaking: true }),
    end: () => mine === line && done({ speaking: false }),
    fail: (rest) => {
      if (mine !== line) return;
      done({ speaking: false });
      if (speechGate.mayStart(Boolean(opts.force))) speakInBrowser(rest, lang, mine, Boolean(opts.force));
    },
  });
}

function speakInBrowser(clean: string, lang: string, mine: number, force: boolean) {
  if (!browserTts()) return;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length || lang === "en") return utter(clean, lang, voices, mine);
  // Chrome fills its list of voices a moment after the first request.
  queuedAt = Date.now();
  setTimeout(() => {
    if (mine !== line) return;
    queuedAt = 0;
    if (speechGate.mayStart(force)) utter(clean, lang, window.speechSynthesis.getVoices(), mine);
  }, 400);
}

function utter(text: string, lang: string, voices: SpeechSynthesisVoice[], mine: number) {
  const voice = voiceFor(lang, voices);
  // An empty list means the browser has not listed its voices; its default voice is acceptable for English only.
  if (!voice && !(lang === "en" && voices.length === 0)) return useSpeechStore.setState({ missingVoice: lang });
  // Sentence by sentence: the voice breathes between them, and Chrome's long-text cut-off (about 15 s) never applies.
  const [now, ...later] = pieces(text);
  if (!now) return;
  const u = new SpeechSynthesisUtterance(now);
  u.lang = voice?.lang ?? "en-IN";
  u.rate = useSpeechStore.getState().slow ? 0.8 : 0.98;
  u.pitch = 1;
  if (voice) u.voice = voice;
  u.onstart = () => {
    if (mine !== line) return;
    queuedAt = 0;
    useSpeechStore.setState({ speaking: true });
  };
  u.onend = () => {
    if (mine !== line) return;
    if (later.length) return utter(later.join(" "), lang, voices, mine);
    queuedAt = 0;
    useSpeechStore.setState({ speaking: false });
  };
  u.onerror = () => {
    if (mine !== line) return;
    queuedAt = 0;
    useSpeechStore.setState({ speaking: false });
  };
  queuedAt = Date.now();
  window.speechSynthesis.speak(u);
}

/** Say the last line again, slower (the "speak more slowly" command). */
export function repeatSlower() {
  useSpeechStore.getState().setSlow(true);
  const { lastSpoken, lastLang } = useSpeechStore.getState();
  if (lastSpoken) speak(lastSpoken, { force: true, lang: lastLang });
}
