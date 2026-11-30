/**
 * The browser's speech recognition (Web Speech API): types, feature detection and plain-language errors.
 * The one recogniser that uses it lives in recogniser.ts. Availability and language quality vary by browser
 * (Chrome and Edge send audio to their own service).
 */
interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string; confidence?: number };
}
export interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
export interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart?: (() => void) | null;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
export type RecognitionCtor = new () => Recognition;

export function browserSpeechCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const UNSUPPORTED_TEXT = "This browser has no speech recognition. Please type instead.";
export const ERROR_TEXT: Record<string, string> = {
  "not-allowed": "Microphone permission was blocked. Allow it in the browser, or type instead.",
  "service-not-allowed": "Speech recognition is not allowed in this browser. Please type instead.",
  "no-speech": "No speech was heard. Try again, closer to the microphone, or type instead.",
  network: "Browser speech recognition needs an internet connection. Please type instead.",
  "audio-capture": "No microphone was found. Please type instead.",
  "language-not-supported": "This browser cannot recognise speech in this language. Choose another, or type instead.",
};
export const OTHER_ERROR_TEXT = "Browser speech recognition stopped with an error. Try again, or type instead.";
