/**
 * Chirag's spoken output (browser text-to-speech). Optional: every spoken line is also shown as text
 * (captions), speech can be muted or stopped at any time, and nothing breaks if the browser has no TTS.
 */
import { create } from "zustand";

const KEY = "seekhscape.speech.v1";

const readMuted = () => {
  try {
    return localStorage.getItem(KEY) === "muted";
  } catch {
    return false;
  }
};

interface SpeechState {
  muted: boolean;
  speaking: boolean;
  lastSpoken: string;
  setMuted: (muted: boolean) => void;
}

export const useSpeechStore = create<SpeechState>((set) => ({
  muted: readMuted(),
  speaking: false,
  lastSpoken: "",
  setMuted: (muted) => {
    try {
      localStorage.setItem(KEY, muted ? "muted" : "on");
    } catch {
      /* ignore */
    }
    if (muted) stopSpeaking();
    set({ muted });
  },
}));

export const ttsSupported = () => typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

export function stopSpeaking() {
  if (ttsSupported()) window.speechSynthesis.cancel();
  useSpeechStore.setState({ speaking: false });
}

/** Speak a line as Chirag. `force` speaks even when muted (explicit "Play" button). */
export function speak(text: string, opts: { force?: boolean; lang?: string } = {}) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return;
  useSpeechStore.setState({ lastSpoken: clean });
  if (!ttsSupported() || (useSpeechStore.getState().muted && !opts.force)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  u.lang = opts.lang ?? "en-IN";
  u.rate = 1;
  u.pitch = 1.1;
  const voice = synth.getVoices().find((v) => v.lang === u.lang) ?? synth.getVoices().find((v) => v.lang.startsWith("en"));
  if (voice) u.voice = voice;
  u.onstart = () => useSpeechStore.setState({ speaking: true });
  u.onend = u.onerror = () => useSpeechStore.setState({ speaking: false });
  synth.speak(u);
}
