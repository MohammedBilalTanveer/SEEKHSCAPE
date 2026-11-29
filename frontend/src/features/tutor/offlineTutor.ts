/**
 * Offline copy of the lessons and of the server's deterministic rubric tutor. Used only when the API cannot be
 * reached, so a world never becomes unusable. The content file is generated (tools/content/export_offline.py) and
 * lazily loaded; the rubric here mirrors backend/app/services/guide_service.py and is compared with it in tests.
 */
import type { GuideFeedback, GuideRequest, Lesson, Mission, TutorFeedback, TutorRequest } from "../../api/types";

interface Idea {
  id: string;
  label: string;
  patterns: string[];
  min_matches: number;
}
interface Rubric {
  id: string;
  prompt: string;
  ideas: Idea[];
  required: number;
  misconceptions: { id: string; patterns: string[]; response: string }[];
  follow_ups: Record<string, string>;
  fact_ids: string[];
  praise: string;
}
type FullLesson = Omit<Lesson, "missions" | "object_prompts"> & {
  missions: (Rubric & Lesson["missions"][number])[];
  object_prompts: (Omit<Rubric, "id" | "prompt" | "misconceptions" | "follow_ups"> & { object_id: string; question: string })[];
};
interface Snapshot {
  lessons: Record<string, FullLesson>;
  missions: Mission[];
}

let cache: Promise<Snapshot> | null = null;
const snapshot = (): Promise<Snapshot> => (cache ??= import("../../content/offline/lessons.json").then((m) => m.default as unknown as Snapshot));

export async function offlineLesson(id: string): Promise<Lesson | null> {
  const l = (await snapshot()).lessons[id];
  return l ? { ...l, object_prompts: l.object_prompts.map((p) => ({ object_id: p.object_id, question: p.question })) } : null;
}

export const offlineMissions = async (): Promise<Mission[]> => (await snapshot()).missions;

const re = (p: string) => new RegExp(p);

export async function offlineGuide(req: GuideRequest): Promise<GuideFeedback | null> {
  const { lessons } = await snapshot();
  const lesson = Object.values(lessons).find((l) => l.missions.some((m) => m.id === req.mission_id));
  if (!lesson) return null;
  const obj = req.object_id ? lesson.object_prompts.find((p) => p.object_id === req.object_id) : undefined;
  const mission: Rubric = obj ? { ...obj, id: `object:${obj.object_id}`, prompt: obj.question, misconceptions: [], follow_ups: {} } : lesson.missions.find((m) => m.id === req.mission_id)!;

  const text = req.student_text.toLowerCase().replace(/’/g, "'").replace(/\s+/g, " ").trim();
  const ids = [...new Set(mission.fact_ids.flatMap((f) => lesson.facts.find((x) => x.id === f)!.sources))];
  const sources = ids.map((id) => lesson.sources.find((s) => s.id === id)!).map(({ id, title, publisher, url }) => ({ id, title, publisher, url }));
  const label = Object.fromEntries(mission.ideas.map((i) => [i.id, i.label]));
  const base = { matched_ideas: [] as string[], missing_ideas: [] as string[], misconception: null, follow_up: mission.prompt as string | null, provider: "offline rules", sources };

  if (text.length < 10)
    return { ...base, message: "I'd love to hear your thinking. Tell me what you noticed and why you think it happened.", understanding: "not_yet", missing_ideas: mission.ideas.map((i) => i.label) };
  for (const rule of mission.misconceptions) if (rule.patterns.some((p) => re(p).test(text))) return { ...base, message: rule.response, understanding: "not_yet", misconception: rule.id };

  const hits = mission.ideas.filter((i) => i.patterns.filter((p) => re(p).test(text)).length >= i.min_matches).map((i) => i.id);
  const missing = mission.ideas.filter((i) => !hits.includes(i.id)).map((i) => i.id);
  const question = text.endsWith("?") || /^(why|how|what|who|when|where|kya|kyun|kaise)/.test(text);
  if (!hits.length && question) {
    const anchor = lesson.facts.find((f) => f.id === mission.fact_ids[0])?.text ?? lesson.briefing;
    return { ...base, message: `Good question. This lesson's reviewed sources don't answer it directly, so I won't guess. Here is what the lesson does establish: ${anchor}`, understanding: "not_yet", missing_ideas: missing.map((m) => label[m]) };
  }
  const out = { ...base, matched_ideas: hits.map((h) => label[h]), missing_ideas: missing.map((m) => label[m]) };
  if (hits.length >= mission.required) return { ...out, message: mission.praise, understanding: "understood", follow_up: null };
  if (hits.length)
    return { ...out, message: `Good start: you used ${hits.map((h) => label[h]).join(", ")}.`, understanding: "developing", follow_up: mission.follow_ups[missing.find((m) => m in mission.follow_ups) ?? ""] ?? `Can you add: ${label[missing[0]]}?` };
  return { ...out, message: "Thanks for explaining. Try to use what you observed in the scene.", understanding: "not_yet" };
}

/** Small local stand-in for /api/tutor/feedback (electricity). The circuit engine stays the authority. */
export function offlineElectricity(req: TutorRequest): TutorFeedback {
  const t = req.student_explanation.toLowerCase();
  const path = /(closed|complete|full|unbroken).*(circuit|path|loop)|(circuit|path|loop).*(closed|complete)|back to the battery/.test(t);
  const sw = /switch/.test(t) && /(open|close|break|gap|stop|control|on|off)/.test(t);
  const used = /(uses? up|used up|consum).*current|current.*(uses? up|used up|consum)/.test(t);
  const base = { identified_concept: null as string | null, misconception: null as string | null, encourage_retry: true, provider: "offline rules", fallback_used: true };
  if (used) return { ...base, misconception: "current_used_up", understanding: "not_yet", message: "Current is not used up by the bulb: the same current returns to the battery. What does the bulb change instead?", next_hint: "Is the current before and after the bulb the same?" };
  if (path && sw) return { ...base, identified_concept: "closed_circuit", encourage_retry: false, understanding: "understood", message: "Yes: the bulb glows when the path is complete, and the switch opens or closes that path.", next_hint: null };
  if (path || sw) return { ...base, identified_concept: path ? "closed_circuit" : "switch_role", understanding: "developing", message: "Good start.", next_hint: path ? "What does the switch do to that path?" : "What does current need so that it can flow all the way round?" };
  return { ...base, understanding: "not_yet", message: "Use what you saw: trace the path from the battery and back again.", next_hint: "Is there a complete path through the bulb and the switch?" };
}
