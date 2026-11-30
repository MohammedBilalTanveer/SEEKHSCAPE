/**
 * The learning catalogue in the browser: a build-time copy of the backend's public catalogue
 * (`python -m app.content.export_catalog`; a backend test fails if the two drift).
 * Used to label actions and for the offline fallback when the API cannot be reached.
 */
import raw from "../../content/catalog.json";

export interface CatalogTopic {
  id: string;
  title: string;
  subject: string;
  module: string;
  route: string;
  status: "available" | "coming_soon";
  world_id: string | null;
  tour_id: string | null;
  start_waypoint: string | null;
  aliases: string[];
  related: string[];
  closest: string | null;
  summary: string;
}

export const CATALOG = raw as unknown as { topics: CatalogTopic[]; worlds: Record<string, { id: string; label: string }[]>; controls: { id: string; world_id: string; label: string; values: string[]; confirm: boolean; number: number[] | null; unit: string; params: Record<string, string[]>; optional: string[]; reversible: boolean }[] };

export const topicById = (id: string | null | undefined) => CATALOG.topics.find((t) => t.id === id);

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** "Do not ..." in the six languages. Read from the original words: norm() drops the vowel signs of Indian scripts. */
const NEGATION = [
  /(?<![\p{L}\p{M}])(don'?t|do not|never|not|no|nope|stop|cancel|without|instead of|mat|nahi|nahin|nahee|naa?)(?![\p{L}\p{M}])/iu,
  /(?<![\p{L}\p{M}])(मत|नहीं|नही|नहिं|ना|न)(?![\p{L}\p{M}])/u,
  /ಬೇಡ|ಇಲ್ಲ|ಅಲ್ಲ|ಬಾರದು/u, // Kannada, Tamil and Telugu join the negative to the verb
  /வேண்டாம்|வேணாம்|இல்லை|கூடாது|அல்ல|மாட்டேன்/u,
  /వద్దు|వొద్దు|కాదు|లేదు|కూడదు/u,
];
/** A question is answered, never treated as a request to go somewhere ("can you take me to ..." is a request). */
const QUESTION = [
  /^\s*(what|why|how|when|where|who|whose|which|is|are|was|were|do|does|did|should|has|have|if)(?![\p{L}\p{M}])/iu,
  /(?<![\p{L}\p{M}])(kya|kyaa|kyu|kyun|kyon|kaise|kaisa|kab|kahan|kaun|kitna|kitne|क्या|क्यों|कैसे|कब|कहाँ|कहां|कौन|कितना|कितने)(?![\p{L}\p{M}])/iu,
  /ಏನು|ಏಕೆ|ಯಾಕೆ|ಹೇಗೆ|ಯಾವಾಗ|ಎಲ್ಲಿ|ಯಾರು|என்ன|ஏன்|எப்படி|எப்போது|எங்கே|யார்|ఏమిటి|ఎందుకు|ఎలా|ఎప్పుడు|ఎక్కడ|ఎవరు/u,
];
const POLITE = /^\s*(please\s+)?(can|could|will|would)\s+(you|we|i)\b/i;
const refusesOrAsks = (text: string) => {
  const t = text.normalize("NFC").replace(/[’‘]/g, "'");
  return NEGATION.some((r) => r.test(t)) || QUESTION.some((r) => r.test(t)) || (/[?？]\s*$/.test(t) && !POLITE.test(t));
};

/**
 * Offline-only discovery: exact alias match (longest first) for an explicit "take me / show me / I want to learn" request.
 * Deliberately narrow: anything else waits for the server or goes to the world's tutor.
 */
export function offlineDiscover(text: string): CatalogTopic | null {
  if (refusesOrAsks(text)) return null;
  const t = ` ${norm(text)} `;
  if (!/\b(take me|show me|i want to (learn|see|explore|go)|let'?s (learn|explore|go)|open|go to|le chalo|dikhao|ke baare mein)\b/.test(t)) return null;
  const pairs = CATALOG.topics.flatMap((tp) => [tp.title, ...tp.aliases].map((a) => [norm(a), tp] as const)).sort((a, b) => b[0].length - a[0].length);
  const hit = pairs.find(([a]) => a.length >= 3 && t.includes(` ${a} `));
  return hit && hit[1].status === "available" ? hit[1] : null;
}
