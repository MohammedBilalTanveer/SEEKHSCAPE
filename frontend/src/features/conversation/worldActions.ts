/**
 * The allow-list of things a conversation may do inside the current world. A world page registers only the controls
 * it really has (useWorldActions); the conversation executes an action only if a handler is registered here AND the
 * server validated it against the catalogue. Nothing from a model or a transcript is ever executed as code.
 */
import { useEffect, useRef } from "react";

export interface WorldActionHandlers {
  /** Scene / simulation controls by catalogue control id. Return a line for Chirag (result or refusal), "" if the world already spoke, or nothing for a plain confirmation. */
  controls?: Record<string, (value?: string | null) => string | void>;
  /** Field trips: travel to another stop (stop ids are the catalogue waypoints of "field-<trip>"). */
  openStop?: (stopId: string) => void;
  /** Catalogue world id when it differs from the 3D WorldDef id (field trips: "field-ganga"). */
  conversationWorld?: string | null;
  /** Re-explain the object the learner is inspecting. */
  explainFocus?: () => void;
  /** Show the next step (opens the mission panel). */
  showHint?: () => void;
}

export const registry: { world: WorldActionHandlers; owner: object | null; navigate: ((to: string) => void) | null } = { world: {}, owner: null, navigate: null };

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
