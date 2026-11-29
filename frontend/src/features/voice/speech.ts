/**
 * Chirag's spoken output (browser text-to-speech). Optional: every spoken line is also shown as text
 * (captions), speech can be muted, stopped or slowed at any time, and nothing breaks if the browser has no TTS.
 * One utterance at a time: a new line cancels the previous one, so Chirag never talks over himself.
 */
import { create } from "zustand";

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

/** BCP-47 voice locale for each reply language. */
export const SPEECH_LOCALE: Record<string, string> = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };

interface SpeechState {
  muted: boolean;
  speaking: boolean;
  lastSpoken: string;
  lastLang: string;
  slow: boolean;
  setMuted: (muted: boolean) => void;
  setSlow: (slow: boolean) => void;
}

export const useSpeechStore = create<SpeechState>((set) => ({
  muted: read(KEY, "on") === "muted",
  speaking: false,
  lastSpoken: "",
  lastLang: "en",
  slow: read(RATE_KEY, "normal") === "slow",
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

export const ttsSupported = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/** Is there an installed voice for this language? (Hindi and Kannada voices are not on every device.) */
export function hasVoiceFor(lang: string): boolean {
  if (!ttsSupported()) return false;
  const prefix = (SPEECH_LOCALE[lang] ?? lang).slice(0, 2);
  return window.speechSynthesis.getVoices().some((v) => v.lang.toLowerCase().startsWith(prefix));
}

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
  useSpeechStore.setState({ speaking: false });
}

/** Speak a line as Chirag. `force` speaks even when muted (explicit "Replay" button). `lang` is the reply language (en/hi/kn). */
export function speak(text: string, opts: { force?: boolean; lang?: string } = {}) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return;
  const lang = opts.lang ?? "en";
  useSpeechStore.setState({ lastSpoken: clean, lastLang: lang });
  if (!ttsSupported() || (useSpeechStore.getState().muted && !opts.force)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = SPEECH_LOCALE[lang] ?? lang;
  u.rate = useSpeechStore.getState().slow ? 0.8 : 1;
  u.pitch = 1.1;
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang === u.lang) ?? voices.find((v) => v.lang.toLowerCase().startsWith(u.lang.slice(0, 2))) ?? (lang === "en" ? voices.find((v) => v.lang.startsWith("en")) : undefined);
  if (voice) u.voice = voice;
  u.onstart = () => useSpeechStore.setState({ speaking: true });
  u.onend = u.onerror = () => useSpeechStore.setState({ speaking: false });
  synth.speak(u);
}

/** Say the last line again, slower (the "speak more slowly" command). */
export function repeatSlower() {
  useSpeechStore.getState().setSlow(true);
  const { lastSpoken, lastLang } = useSpeechStore.getState();
  if (lastSpoken) speak(lastSpoken, { force: true, lang: lastLang });
}
