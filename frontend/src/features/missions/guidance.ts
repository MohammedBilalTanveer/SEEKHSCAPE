import type { Mission } from "../../api/types";
import { isExperimentSuccess } from "../circuit/circuitEngine";
import { TERMINAL_LABELS, type CircuitResult, type TerminalId } from "../circuit/circuitTypes";

export type Tone = "info" | "success" | "warning" | "danger";

export interface Guidance {
  step: string;
  tone: Tone;
  companionMood: "idle" | "thinking" | "happy" | "concerned";
}

/** One instruction at a time, derived only from deterministic circuit state. */
export function missionGuidance(
  mission: Mission,
  circuit: CircuitResult,
  pending: TerminalId | null,
  experimentSolved: boolean,
): Guidance {
  if (pending) {
    return { step: `${TERMINAL_LABELS[pending]} selected. Now click the terminal you want to connect it to.`, tone: "info", companionMood: "thinking" };
  }
  if (circuit.shortCircuit) {
    return {
      step: "Short circuit! The battery terminals are joined without going through the bulb. Select that wire and remove it.",
      tone: "danger",
      companionMood: "concerned",
    };
  }
  if (mission.success_condition === "explanation_understood") {
    if (!circuit.bulbOn) return { step: "The bulb is off. Close the switch (or repair the loop) so you can observe the working circuit.", tone: "warning", companionMood: "thinking" };
    return { step: "Toggle the switch and watch the bulb, then explain why it glows and what the switch does.", tone: "info", companionMood: "idle" };
  }
  if (experimentSolved && isExperimentSuccess(circuit)) {
    return { step: "It works! Now explain in your own words why the bulb glows. Speak with Wispr Flow or type.", tone: "success", companionMood: "happy" };
  }
  if (circuit.bulbOn && !circuit.switchInSeries) {
    return { step: "The bulb glows, but the switch cannot control it. Put the switch into the loop so it can break the path.", tone: "warning", companionMood: "thinking" };
  }
  switch (circuit.status) {
    case "no_wires":
      return { step: "Click the red + terminal on the battery to start your first wire.", tone: "info", companionMood: "idle" };
    case "switch_open":
      return { step: "Your loop is complete, but the switch is open. Click the switch lever to close it.", tone: "warning", companionMood: "thinking" };
    case "incomplete": {
      const missing = circuit.missingConnections[0];
      return {
        step: missing
          ? `The path is not complete yet. ${TERMINAL_LABELS[missing]} has no wire.`
          : "Every terminal has a wire, but the path does not lead back to the battery's - terminal. Trace it from + to -.",
        tone: "warning",
        companionMood: "thinking",
      };
    }
    default:
      return { step: "Keep experimenting!", tone: "info", companionMood: "idle" };
  }
}

export const STATUS_TEXT: Record<CircuitResult["status"], string> = {
  no_wires: "No wires yet",
  incomplete: "Open circuit: path incomplete",
  switch_open: "Path complete, switch open",
  bulb_on: "Closed circuit: bulb ON",
  short_circuit: "Short circuit: bulb bypassed",
};
