/** Shared helpers for the world handlers: results, browser-side validation against the catalogue, panels, limits. */
import raw from "../../content/catalog.json";
import type { Lesson } from "../../api/types";
import type { ActionResult, ActionStatus, WorldActionHandlers } from "../conversation/worldActions";
import { useExploration } from "../exploration/explorationStore";

export interface CatalogControl {
  id: string;
  world_id: string;
  label: string;
  values: string[];
  confirm: boolean;
  number: number[] | null;
  unit: string;
  params: Record<string, string[] | undefined>;
  optional: string[];
  reversible: boolean;
}
export const CONTROLS = raw.controls as unknown as CatalogControl[];

export type Args = Record<string, string>;
/** A handler whose value and params were already checked against the catalogue. */
export type Handler = (value: string, params: Args) => ActionResult;
export type Handlers = Record<string, Handler>;
export type Controls = Record<string, (value?: string | null, params?: Args) => ActionResult>;

const result =
  (status: ActionStatus) =>
  (say: string, state?: string, next?: string): ActionResult => ({ status, say, ...(state ? { state } : {}), ...(next ? { next } : {}) });
export const done = result("completed");
export const rejected = result("rejected_invalid_state");
export const unsupported = result("not_supported");
export const failed = result("failed_recoverable");
export const clarify = result("needs_clarification");

/** A plain decimal number, or null. "Infinity", "1e3", "0x10", "" and "NaN" are all refused. */
export function parseNumber(text: string | null | undefined): number | null {
  const t = (text ?? "").trim();
  return /^-?\d{1,6}(\.\d{1,6})?$/.test(t) ? Number(t) : null;
}

/** null when the arguments are allowed by the catalogue, otherwise the refusal to speak. */
export function validate(c: CatalogControl, value: string | null | undefined, params: Args): ActionResult | null {
  if (c.number) {
    const [min, max] = c.number;
    if (!value?.trim()) return clarify(`What should the ${c.label.toLowerCase()} be?`, undefined, `Choose from ${min} to ${max} ${c.unit}.`);
    const n = parseNumber(value);
    if (n === null || n < min || n > max) return rejected(`I can set the ${c.label.toLowerCase()} only from ${min} to ${max} ${c.unit}.`, "Nothing was changed.");
  } else if (c.values.length) {
    if (!value) return clarify(`${c.label}: which one?`, undefined, `You can say: ${c.values.join(", ")}.`);
    if (!c.values.includes(value)) return unsupported(`${c.label}: that choice does not exist here.`, "Nothing was changed.");
  }
  for (const [k, v] of Object.entries(params)) {
    const allowed = Object.prototype.hasOwnProperty.call(c.params, k) ? c.params[k] : undefined;
    if (!allowed?.includes(v)) return unsupported(`${c.label}: I don't know that ${k}.`, "Nothing was changed.");
  }
  for (const k of Object.keys(c.params)) if (!c.optional.includes(k) && params[k] === undefined) return clarify(`${c.label}: which ${k}?`);
  return null;
}

/** The handlers a world registers: only catalogue controls of that world, each behind validation. */
export function guard(worldId: string, handlers: Handlers): Controls {
  const out: Controls = {};
  for (const c of CONTROLS) {
    const fn = c.world_id === worldId ? handlers[c.id] : undefined;
    if (!fn) continue;
    out[c.id] = (value, params = {}) => {
      const refusal = validate(c, value, params);
      if (refusal) return refusal;
      try {
        return fn(c.values.length || c.number ? (value as string) : "", params);
      } catch {
        return failed("Something went wrong with that. Please try again.");
      }
    };
  }
  return out satisfies NonNullable<WorldActionHandlers["controls"]>;
}

/** describe(): at most 12 keys of at most 200 characters; empty values are left out. */
export function compact(state: Record<string, string | null | undefined | false>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(state)
      .filter((e): e is [string, string] => Boolean(e[1]))
      .slice(0, 12)
      .map(([k, v]) => [k, v.length > 200 ? `${v.slice(0, 197)}...` : v]),
  );
}

/** "Close this": the pause menu, else the inspector or the mission drawer. True only when one was open. */
export function closeTopPanel(): boolean {
  const s = useExploration.getState();
  if (s.mode === "pause") {
    s.setMode("explore");
    return true;
  }
  if (s.inspectingId || s.panel !== "none") {
    s.openPanel("none");
    return true;
  }
  return false;
}

export interface Spot {
  id: string;
  title: string;
  facts: string[];
  type?: string;
}
export interface InspectPort {
  spots: Spot[];
  lesson: Lesson | null;
  visit: (id: string) => void;
  /** The walkable view is on screen, so the inspect panel can be seen. */
  walking: () => boolean;
}

export const factText = (lesson: Lesson | null, id: string | undefined) => lesson?.facts.find((f) => f.id === id)?.text;

/** The same words a click gives: the title, its first reviewed fact and the question about this object. */
export function inspectLine(p: Pick<InspectPort, "spots" | "lesson">, id: string): string | null {
  const spot = p.spots.find((s) => s.id === id);
  if (!spot) return null;
  const q = p.lesson?.object_prompts?.find((x) => x.object_id === id)?.question;
  return [`${spot.title}.`, factText(p.lesson, spot.facts[0]), q].filter(Boolean).join(" ");
}

/** Open the inspect panel a click would open. The player does not move. */
export function inspectObject(p: InspectPort, id: string): ActionResult {
  const spot = p.spots.find((s) => s.id === id && s.type !== "enter");
  const line = inspectLine(p, id);
  if (!spot || !line) return unsupported("There is nothing with that name to inspect here.");
  p.visit(id);
  const st = useExploration.getState();
  st.inspect(id);
  if (p.walking() && st.mode !== "explore") st.setMode("explore");
  if (useExploration.getState().inspectingId !== id) return failed(`I could not open ${spot.title}. Please try again.`);
  return done(line, p.walking() ? undefined : "Its panel opens in the walking view.");
}

/** "Explain this" for whatever is being inspected, however it was opened; otherwise the world's own explanation. */
export function explainInspected(p: Pick<InspectPort, "spots" | "lesson">, speak: (t: string) => void, otherwise: () => void) {
  const id = useExploration.getState().inspectingId;
  const line = id ? inspectLine(p, id) : null;
  if (line) speak(line);
  else otherwise();
}

export const inspectedTitle = (spots: Spot[]) => spots.find((s) => s.id === useExploration.getState().inspectingId)?.title ?? null;
