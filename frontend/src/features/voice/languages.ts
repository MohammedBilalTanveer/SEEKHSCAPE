/**
 * The six conversation languages. Each layer has its own status, because being able to type in a language does not
 * mean a microphone or a voice was ever tested in it. Nothing here is "supported" without evidence in this repository.
 */
import type { ReplyLanguage } from "../../api/types";

export type LayerStatus = "supported" | "beta" | "unverified" | "none";
export type Layer = "input" | "intent" | "reply" | "content" | "tts";
export const LAYER_LABEL: Record<Layer, string> = { input: "speech input", intent: "understanding", reply: "replies", content: "lesson facts", tts: "spoken voice" };
export const STATUS_LABEL: Record<LayerStatus, string> = { supported: "supported", beta: "beta", unverified: "not verified", none: "English only" };

export interface VoiceLanguageInfo {
  id: ReplyLanguage;
  /** The language's own name. */
  name: string;
  english: string;
  locale: string;
  status: Record<Layer, LayerStatus>;
}

export const VOICE_LANGUAGES: readonly VoiceLanguageInfo[] = [
  { id: "en", name: "English", english: "English", locale: "en-IN", status: { input: "unverified", intent: "supported", reply: "supported", content: "supported", tts: "unverified" } },
  { id: "hi", name: "हिन्दी", english: "Hindi", locale: "hi-IN", status: { input: "unverified", intent: "beta", reply: "beta", content: "none", tts: "unverified" } },
  { id: "hinglish", name: "Hinglish", english: "Hinglish", locale: "hi-IN", status: { input: "unverified", intent: "beta", reply: "unverified", content: "none", tts: "unverified" } },
  { id: "kn", name: "ಕನ್ನಡ", english: "Kannada", locale: "kn-IN", status: { input: "unverified", intent: "unverified", reply: "unverified", content: "none", tts: "unverified" } },
  { id: "ta", name: "தமிழ்", english: "Tamil", locale: "ta-IN", status: { input: "unverified", intent: "unverified", reply: "unverified", content: "none", tts: "unverified" } },
  { id: "te", name: "తెలుగు", english: "Telugu", locale: "te-IN", status: { input: "unverified", intent: "unverified", reply: "unverified", content: "none", tts: "unverified" } },
];

export type VoiceLanguage = ReplyLanguage | "auto";
export const isReplyLanguage = (v: unknown): v is ReplyLanguage => VOICE_LANGUAGES.some((l) => l.id === v);
export const languageInfo = (id: VoiceLanguage) => VOICE_LANGUAGES.find((l) => l.id === id);

export type HinglishLocale = "hi-IN" | "en-IN";

/** Which recognition model the browser is asked for. Auto follows the browser's language when it is one of ours. */
export function localeOf(id: VoiceLanguage, hinglish: HinglishLocale = "hi-IN"): string {
  if (id === "hinglish") return hinglish;
  if (id !== "auto") return languageInfo(id)!.locale;
  const browser = typeof navigator === "undefined" ? "" : (navigator.language ?? "").slice(0, 2).toLowerCase();
  return VOICE_LANGUAGES.find((l) => l.id === browser)?.locale ?? "en-IN";
}

const SCRIPTS: [ReplyLanguage, RegExp][] = [
  ["hi", /\p{Script=Devanagari}/gu],
  ["kn", /\p{Script=Kannada}/gu],
  ["ta", /\p{Script=Tamil}/gu],
  ["te", /\p{Script=Telugu}/gu],
];
/** The language whose script most of the text is written in, or null for mostly Latin text. */
export function scriptLanguage(text: string): ReplyLanguage | null {
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  const [best, count] = SCRIPTS.map(([l, re]) => [l, text.match(re)?.length ?? 0] as const).reduce((a, b) => (b[1] > a[1] ? b : a));
  return count > 0 && count >= latin ? best : null;
}

/** The reply language sent with a turn. A chosen language always wins; Auto follows the script of these words only. */
export const preferredFor = (choice: VoiceLanguage, text: string): ReplyLanguage => (choice === "auto" ? scriptLanguage(text) ?? "en" : choice);

const KEY = "seekhscape.voice.language.v1";
const HINGLISH_KEY = "seekhscape.voice.hinglish.v1";
const read = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* preferences are optional */
  }
};
export const readLanguage = (): VoiceLanguage => {
  const v = read(KEY);
  return isReplyLanguage(v) ? v : "auto";
};
export const writeLanguage = (l: VoiceLanguage) => write(KEY, l);
export const readHinglishLocale = (): HinglishLocale => (read(HINGLISH_KEY) === "en-IN" ? "en-IN" : "hi-IN");
export const writeHinglishLocale = (l: HinglishLocale) => write(HINGLISH_KEY, l);
