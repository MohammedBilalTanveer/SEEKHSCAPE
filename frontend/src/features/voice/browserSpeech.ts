/**
 * OPTIONAL browser speech recognition (Web Speech API). Feature-detected; the microphone is only
 * requested after an explicit click. Stops on user stop, error, timeout, page hide or unmount.
 * Availability and language quality vary by browser (Chrome/Edge send audio to their own service).
 */
import { useCallback, useEffect, useRef, useState } from "react";

interface RecognitionResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => Recognition;

export function browserSpeechCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type BrowserMicState = "idle" | "listening" | "error" | "unsupported";

const ERROR_TEXT: Record<string, string> = {
  "not-allowed": "Microphone permission was blocked. Allow it in the browser, or type instead.",
  "service-not-allowed": "Speech recognition is not allowed in this browser. Please type instead.",
  "no-speech": "No speech was heard. Try again, closer to the microphone.",
  network: "Browser speech recognition needs an internet connection. Please type instead.",
  "audio-capture": "No microphone was found. Please type instead.",
};

/** Appends recognised speech to `baseText` via onText, keeping interim words visible while speaking. */
export function useBrowserSpeech(onText: (text: string) => void, lang = "en-IN", maxSeconds = 60) {
  const Ctor = browserSpeechCtor();
  const [state, setState] = useState<BrowserMicState>(Ctor ? "idle" : "unsupported");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    rec.current?.stop();
  }, []);

  const start = useCallback(
    (baseText: string) => {
      if (!Ctor) return;
      rec.current?.abort();
      const r = new Ctor();
      r.lang = lang;
      r.continuous = true;
      r.interimResults = true;
      const prefix = baseText ? `${baseText.trimEnd()} ` : "";
      let finalText = "";
      r.onresult = (e) => {
        let interim = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) finalText += res[0].transcript;
          else interim += res[0].transcript;
        }
        onText((prefix + finalText + interim).replace(/\s+/g, " "));
      };
      r.onerror = (e) => {
        setError(ERROR_TEXT[e.error] ?? "Browser speech recognition stopped with an error. Your text is safe.");
        setState("error");
      };
      r.onend = () => {
        if (timer.current) clearTimeout(timer.current);
        setState((s) => (s === "error" ? s : "idle"));
        rec.current = null;
      };
      rec.current = r;
      setError(null);
      setState("listening");
      try {
        r.start();
      } catch {
        setState("error");
        setError("Could not start the microphone.");
      }
      timer.current = setTimeout(() => r.stop(), maxSeconds * 1000);
    },
    [Ctor, lang, maxSeconds, onText],
  );

  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && rec.current?.stop();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      if (timer.current) clearTimeout(timer.current);
      rec.current?.abort();
    };
  }, []);

  return { supported: Boolean(Ctor), state, error, start, stop };
}
