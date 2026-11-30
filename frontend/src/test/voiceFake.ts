/** A stand-in for the browser's recogniser and speech output, driven by the tests. */
import { vi } from "vitest";

export interface Said {
  text: string;
  final?: boolean;
  confidence?: number;
}
export class FakeRecognition {
  static all: FakeRecognition[] = [];
  static get last() {
    return FakeRecognition.all[FakeRecognition.all.length - 1];
  }
  lang = "";
  continuous = false;
  interimResults = false;
  running = false;
  onstart: (() => void) | null = null;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    FakeRecognition.all.push(this);
  }
  start() {
    this.running = true;
  }
  stop() {
    this.end();
  }
  abort() {
    this.running = false;
  }
  end() {
    this.running = false;
    this.onend?.();
  }
  hear(...said: Said[]) {
    this.onresult?.({ resultIndex: 0, results: said.map((s) => ({ isFinal: s.final ?? true, 0: { transcript: s.text, confidence: s.confidence ?? 0 } })) });
  }
  fail(error: string) {
    this.onerror?.({ error });
    this.end();
  }
}

export class FakeUtterance {
  lang = "";
  rate = 1;
  pitch = 1;
  voice: { lang: string } | null = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}
export function fakeSpeech(langs: string[]) {
  const spoken: FakeUtterance[] = [];
  const synth = { speak: (u: FakeUtterance) => void spoken.push(u), cancel: vi.fn(), getVoices: () => langs.map((lang) => ({ lang })) };
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  return { spoken, synth };
}
export const setVisibility = (value: "hidden" | "visible") => {
  Object.defineProperty(document, "visibilityState", { value, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
};
