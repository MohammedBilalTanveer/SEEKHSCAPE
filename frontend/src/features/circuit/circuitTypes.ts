export type ComponentKind = "battery" | "bulb" | "switch";

export const TERMINAL_IDS = ["battery.pos", "battery.neg", "bulb.a", "bulb.b", "switch.a", "switch.b"] as const;
export type TerminalId = (typeof TERMINAL_IDS)[number];

export interface Wire {
  id: string;
  from: TerminalId;
  to: TerminalId;
}

export type CircuitStatus = "no_wires" | "short_circuit" | "bulb_on" | "switch_open" | "incomplete";

export interface CircuitResult {
  /** A loop through the bulb exists when the switch is closed (and it is not shorted). */
  isComplete: boolean;
  bulbOn: boolean;
  shortCircuit: boolean;
  /** The switch actually controls the bulb (open = off, closed = on). */
  switchInSeries: boolean;
  status: CircuitStatus;
  missingConnections: TerminalId[];
  /** Wires carrying current right now, mapped to flow direction along from->to (1) or to->from (-1). */
  currentFlow: Record<string, 1 | -1>;
}

export type AddWireResult =
  | { ok: true; wires: Wire[]; wire: Wire }
  | { ok: false; wires: Wire[]; reason: "self_connection" | "duplicate" | "unknown_terminal" };

export const TERMINAL_LABELS: Record<TerminalId, string> = {
  "battery.pos": "Battery + terminal",
  "battery.neg": "Battery - terminal",
  "bulb.a": "Bulb left terminal",
  "bulb.b": "Bulb right terminal",
  "switch.a": "Switch left terminal",
  "switch.b": "Switch right terminal",
};
