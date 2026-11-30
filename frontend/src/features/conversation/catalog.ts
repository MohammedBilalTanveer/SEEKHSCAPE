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
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Offline-only discovery: exact alias match (longest first) for an explicit "take me / show me / I want to learn" request.
 * Deliberately narrow: anything else waits for the server or goes to the world's tutor.
 */
export function offlineDiscover(text: string): CatalogTopic | null {
  const t = ` ${norm(text)} `;
  if (!/\b(take me|show me|i want to (learn|see|explore|go)|let'?s (learn|explore|go)|open|go to|le chalo|dikhao|ke baare mein)\b/.test(t)) return null;
  const pairs = CATALOG.topics.flatMap((tp) => [tp.title, ...tp.aliases].map((a) => [norm(a), tp] as const)).sort((a, b) => b[0].length - a[0].length);
  const hit = pairs.find(([a]) => a.length >= 3 && t.includes(` ${a} `));
  return hit && hit[1].status === "available" ? hit[1] : null;
}
