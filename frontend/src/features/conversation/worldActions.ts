/**
 * The allow-list of things a conversation may do inside the current world. A world page registers only the controls
 * it really has (useWorldActions); the conversation executes an action only if a handler is registered here AND the
 * server validated it against the catalogue. Nothing from a model or a transcript is ever executed as code.
 */
import { useEffect, useRef } from "react";

export type ActionStatus = "completed" | "needs_clarification" | "needs_confirmation" | "not_supported" | "rejected_invalid_state" | "failed_recoverable";
/** What really happened, reported after the canonical store changed. A plain string means "completed" with that line. */
export interface ActionResult {
  status: ActionStatus;
  /** Chirag's line. Must describe the real state, never the intention. */
  say: string;
  /** Real state after the action, e.g. "The circuit is still incomplete." Appended when `say` does not already contain it. */
  state?: string;
  /** Short follow-up question. */
  next?: string;
}
export type ControlOutcome = string | ActionResult | void;

/** The running quiz, registered by features/quiz (there is one at most). */
export interface QuizHandlers {
  context: () => import("../../api/types").QuizContext | null;
  start: (topicId: string) => void;
  answer: (optionId: string) => void;
  /** Close the card. False when no quiz is open. */
  close?: () => boolean;
  control: (c: "next" | "repeat" | "hint" | "explain" | "finish" | "again") => void;
}

export interface WorldActionHandlers {
  /** Scene / simulation controls by catalogue control id. Return a line for Chirag (result or refusal), "" if the world already spoke, or nothing for a plain confirmation. */
  controls?: Record<string, (value?: string | null, params?: Record<string, string>) => ControlOutcome>;
  /** Deterministic state for Chirag's context, as short text ("bulb": "off"). Read at the moment of speaking. */
  describe?: () => Record<string, string>;
  /** Field trips: travel to another stop (stop ids are the catalogue waypoints of "field-<trip>"). */
  openStop?: (stopId: string) => void;
  /** Catalogue world id when it differs from the 3D WorldDef id (field trips: "field-ganga"). */
  conversationWorld?: string | null;
  /** "Close this panel": close the topmost large panel. Return false when none was open. */
  closePanel?: () => boolean;
  /** Re-explain the object the learner is inspecting. */
  explainFocus?: () => void;
  /** Show the next step (opens the mission panel). */
  showHint?: () => void;
}

export const registry: { world: WorldActionHandlers; owner: object | null; navigate: ((to: string) => void) | null; quiz: QuizHandlers | null } = { world: {}, owner: null, navigate: null, quiz: null };

/** Register this world's handlers while the page is mounted (latest render wins). */
export function useWorldActions(handlers: WorldActionHandlers) {
  const owner = useRef({});
  registry.world = handlers;
  registry.owner = owner.current;
  useEffect(
    () => () => {
      if (registry.owner === owner.current) {
        registry.world = {};
        registry.owner = null;
      }
    },
    [],
  );
}
