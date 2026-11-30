/**
 * What is known about each language today, layer by layer. "tested" means automated tests cover it; nothing here has
 * been checked by a native speaker, and no microphone or voice has been checked on a real device.
 * Keep in step with docs/VOICE_AND_LANGUAGE.md.
 */
export type LanguageStatus = "tested" | "beta" | "unverified" | "none";
export const STATUS_WORD: Record<LanguageStatus, string> = { tested: "Tested", beta: "Beta", unverified: "Not checked", none: "English only" };

export const LAYERS = ["Typing to Chirag", "Speaking to Chirag", "Understanding requests", "Chirag's replies", "Lesson facts", "Chirag's spoken voice"] as const;

export interface HomeLanguage {
  id: "en" | "hi" | "hinglish" | "kn" | "ta" | "te";
  label: string;
  native: string;
  lang: string;
  /** Shown beside the name in the panel's language list. */
  short: string;
  /** In the order of LAYERS. */
  status: readonly [LanguageStatus, LanguageStatus, LanguageStatus, LanguageStatus, LanguageStatus, LanguageStatus];
}

const NEW = ["unverified", "unverified", "unverified", "unverified", "none", "unverified"] as const;
export const HOME_LANGUAGES: HomeLanguage[] = [
  { id: "en", label: "English", native: "English", lang: "en", short: "", status: ["tested", "unverified", "tested", "tested", "tested", "unverified"] },
  { id: "hi", label: "Hindi", native: "हिन्दी", lang: "hi", short: "beta", status: ["beta", "unverified", "beta", "beta", "none", "unverified"] },
  { id: "hinglish", label: "Hinglish", native: "Hindi + English", lang: "en", short: "beta", status: ["beta", "unverified", "beta", "unverified", "none", "unverified"] },
  { id: "kn", label: "Kannada", native: "ಕನ್ನಡ", lang: "kn", short: "beta, not checked", status: NEW },
  { id: "ta", label: "Tamil", native: "தமிழ்", lang: "ta", short: "beta, not checked", status: NEW },
  { id: "te", label: "Telugu", native: "తెలుగు", lang: "te", short: "beta, not checked", status: NEW },
];
