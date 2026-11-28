/**
 * Circuit Workshop missions. Success is decided ONLY by the deterministic solver (never by AI).
 * The backend re-checks the same conditions (backend/app/services/workshop_service.py).
 */
import { solveCircuit, type Part, type SolveResult, type WWire } from "./solver";

export interface Reading {
  volts: number; // battery setting
  meterV: number;
  meterI: number;
  resistance: number;
}

export interface Observations {
  /** W2: a valid series arrangement with both bulbs lit has been seen. */
  sawSeries: boolean;
  /** W5: brightness range seen while adjusting the rheostat. */
  minBrightness: number;
  maxBrightness: number;
  readings: Reading[];
}

export const emptyObservations = (): Observations => ({ sawSeries: false, minBrightness: 1, maxBrightness: 0, readings: [] });

export interface WorkshopMission {
  id: string;
  order: number;
  title: string;
  objective: string;
  briefing: string;
  predictPrompt: string;
  explainPrompt: string;
  parts: Part[];
  /** Bench slot (x, z) per part id. */
  slots: Record<string, [number, number]>;
  presetWires: [string, string][];
  /** Adjustable controls shown in the panel. */
  controls: ("batteryVoltage" | "resistorValue" | "rheostat" | "flipLed" | "fuseReset" | "switch" | "recordReading")[];
  hints: string[];
  concepts: string[];
}

const battery = (v = 6): Part => ({ id: "bat", kind: "battery", label: "Battery", value: v });

export const WORKSHOP_MISSIONS: WorkshopMission[] = [
  {
    id: "circuits_led",
    order: 1,
    title: "LED Polarity",
    objective: "Make the LED glow safely: it only conducts one way, and it needs a resistor to limit the current.",
    briefing: "An LED is a diode: current can only flow from its anode, the longer leg, to its cathode. Build a loop with the battery, the 150 ohm resistor and the LED.",
    predictPrompt: "Predict: if you connect the LED the wrong way round, what will happen?",
    explainPrompt: "Explain why the LED needed to face the right way, and what the resistor did.",
    parts: [battery(6), { id: "r1", kind: "resistor", label: "Resistor 150 ohm", value: 150 }, { id: "led", kind: "led", label: "Red LED" }],
    slots: { bat: [-0.45, 0], r1: [0, 0.22], led: [0.42, 0] },
    presetWires: [],
    controls: ["flipLed"],
    hints: [
      "Connect battery + to one end of the resistor.",
      "The LED's anode (longer leg, marked +) must face towards the battery's + side.",
      "Use Flip LED if it stays dark even though every terminal is wired.",
      "Without the resistor the LED current would be far too high.",
    ],
    concepts: ["polarity", "diode", "current_limiting"],
  },
  {
    id: "circuits_series_parallel",
    order: 2,
    title: "Series vs Parallel",
    objective: "Light two bulbs in series, then rebuild them in parallel and compare the brightness.",
    briefing: "In series there is one path through both bulbs. In parallel each bulb gets its own branch across the battery. Build series first, then parallel.",
    predictPrompt: "Predict: will two bulbs in series be brighter or dimmer than two bulbs in parallel?",
    explainPrompt: "Explain why the bulbs were brighter in parallel than in series.",
    parts: [battery(6), { id: "b1", kind: "bulb", label: "Bulb 1" }, { id: "b2", kind: "bulb", label: "Bulb 2" }],
    slots: { bat: [-0.45, 0], b1: [0.1, -0.05], b2: [0.45, 0.2] },
    presetWires: [],
    controls: [],
    hints: [
      "Series: battery + to bulb 1, bulb 1 to bulb 2, bulb 2 back to battery -.",
      "Watch the meter readings: in series each bulb gets about half the voltage.",
      "Parallel: connect each bulb directly across the battery's + and - terminals.",
    ],
    concepts: ["series", "parallel", "voltage_share"],
  },
  {
    id: "circuits_ohms_law",
    order: 3,
    title: "Ohm's Law",
    objective: "Measure current and voltage for a resistor at three battery settings and find the pattern.",
    briefing:
      "Put the ammeter in series with the resistor so the same current flows through both. Put the voltmeter across the resistor. Then record readings at three battery voltages.",
    predictPrompt: "Predict: if you double the battery voltage, what happens to the current?",
    explainPrompt: "Explain the relationship between voltage and current that your readings show.",
    parts: [
      battery(3),
      { id: "r1", kind: "resistor", label: "Resistor", value: 20 },
      { id: "am", kind: "ammeter", label: "Ammeter" },
      { id: "vm", kind: "voltmeter", label: "Voltmeter" },
    ],
    slots: { bat: [-0.5, 0], am: [-0.05, 0.24], r1: [0.35, 0.05], vm: [0.38, -0.25] },
    presetWires: [],
    controls: ["batteryVoltage", "resistorValue", "recordReading"],
    hints: [
      "Series loop: battery + to ammeter +, ammeter COM to the resistor, resistor to battery -.",
      "The voltmeter goes in parallel: one lead on each end of the resistor.",
      "Change the battery voltage and press Record reading each time.",
      "Divide V by I for each reading. What do you notice?",
    ],
    concepts: ["ohms_law", "ammeter_series", "voltmeter_parallel"],
  },
  {
    id: "circuits_dimmer",
    order: 4,
    title: "Build a Dimmer",
    objective: "Use a variable resistor (rheostat) in series to control the bulb's brightness.",
    briefing: "A rheostat is a resistor you can adjust. Put it in series with the bulb and the ammeter, then slide it and watch the current change.",
    predictPrompt: "Predict: what happens to the current when you increase the rheostat's resistance?",
    explainPrompt: "Explain how the rheostat changes the brightness of the bulb.",
    parts: [
      battery(6),
      { id: "rh", kind: "rheostat", label: "Rheostat 0-24 ohm", value: 0 },
      { id: "b1", kind: "bulb", label: "Bulb" },
      { id: "am", kind: "ammeter", label: "Ammeter" },
    ],
    slots: { bat: [-0.5, 0], rh: [-0.05, 0.24], b1: [0.45, 0], am: [0.15, -0.25] },
    presetWires: [],
    controls: ["rheostat"],
    hints: ["Make one loop: battery, rheostat, bulb, ammeter, back to battery.", "Slide the rheostat from 0 to 24 ohm and watch the bulb and the ammeter."],
    concepts: ["resistance", "current_control", "series"],
  },
  {
    id: "circuits_short",
    order: 5,
    title: "Short-Circuit Detective",
    objective: "The fuse keeps blowing. Find the wire that creates a short circuit, remove it, replace the fuse and light the bulb.",
    briefing:
      "A lab partner wired this circuit, but the fuse blew as soon as the switch closed. A fuse protects a circuit by breaking when too much current flows. Find the fault.",
    predictPrompt: "Predict: which wire lets current bypass the bulb?",
    explainPrompt: "Explain what a short circuit is and why the fuse blew.",
    parts: [
      battery(6),
      { id: "fu", kind: "fuse", label: "Fuse 2 A", rating: 2 },
      { id: "sw", kind: "switch", label: "Switch", closed: true },
      { id: "b1", kind: "bulb", label: "Bulb" },
    ],
    slots: { bat: [-0.5, 0], fu: [-0.1, 0.25], sw: [0.25, 0.25], b1: [0.45, -0.1] },
    presetWires: [
      ["bat.a", "fu.a"],
      ["fu.b", "sw.a"],
      ["sw.b", "b1.a"],
      ["b1.b", "bat.b"],
      ["sw.b", "bat.b"],
    ],
    controls: ["switch", "fuseReset"],
    hints: [
      "Trace every path from battery + to battery -. Does any path skip the bulb?",
      "A wire from the switch straight to battery - bypasses the bulb.",
      "Remove that wire, then press Replace fuse.",
    ],
    concepts: ["short_circuit", "fuse", "protection"],
  },
];

export const getWorkshopMission = (id: string) => WORKSHOP_MISSIONS.find((m) => m.id === id);

/** Topology facts derived from the solver result. */
export function analyse(mission: WorkshopMission, parts: Part[], r: SolveResult) {
  const p = r.parts;
  const vt = r.terminalVoltage;
  const bulbs = parts.filter((x) => x.kind === "bulb").map((x) => p[x.id]);
  const bothLit = bulbs.length === 2 && bulbs.every((b) => b.lit);
  const series = bothLit && bulbs.every((b) => Math.abs(b.voltage) < 0.62 * vt) && Math.abs(bulbs[0].current - bulbs[1].current) < 0.02;
  const parallel = bothLit && bulbs.every((b) => Math.abs(b.voltage) > 0.85 * vt);
  const am = p.am;
  const vm = p.vm;
  const res = p.r1 ?? p.rh;
  const ammeterInSeries = Boolean(am && res && Math.abs(res.current) > 0.001 && Math.abs(Math.abs(am.current) - Math.abs(res.current)) < 0.002);
  const voltmeterAcross = Boolean(vm && res && Math.abs(res.voltage) > 0.05 && Math.abs(Math.abs(vm.voltage) - Math.abs(res.voltage)) < 0.03);
  const bulbInSeriesWithRheostat = Boolean(
    p.rh && p.b1 && am && Math.abs(p.b1.current) > 0.01 && Math.abs(Math.abs(p.rh.current) - Math.abs(p.b1.current)) < 0.005 && Math.abs(Math.abs(am.current) - Math.abs(p.b1.current)) < 0.005,
  );
  void mission;
  return { series, parallel, bothLit, ammeterInSeries, voltmeterAcross, bulbInSeriesWithRheostat };
}

export interface Verdict {
  success: boolean;
  status: string;
}

export function checkMission(mission: WorkshopMission, parts: Part[], wires: WWire[], obs: Observations): Verdict {
  const r = solveCircuit(parts, wires);
  const a = analyse(mission, parts, r);
  switch (mission.id) {
    case "circuits_led": {
      const led = r.parts.led;
      if (led.lit && led.overcurrent) return { success: false, status: "The LED is lit but the current is far too high: it would burn out. Add the resistor in series." };
      if (led.lit) return { success: true, status: "The LED glows safely: correct polarity, current limited by the resistor." };
      const ledV = led.voltage;
      if (led.connected && ledV < -0.5) return { success: false, status: "The LED is reverse-biased (cathode towards +). No current flows. Try flipping it." };
      return { success: false, status: "No current through the LED yet. Complete the loop." };
    }
    case "circuits_series_parallel":
      if (a.parallel) return obs.sawSeries ? { success: true, status: "Parallel: both bulbs are bright. You have now seen both arrangements." } : { success: false, status: "Parallel works! Now also build the series version to compare." };
      if (a.series) return { success: false, status: obs.sawSeries ? "Series: both bulbs share the voltage, so they are dim. Now rebuild them in parallel." : "Series: both bulbs are dim. Now rebuild them in parallel." };
      return { success: false, status: "Light both bulbs, first in series." };
    case "circuits_ohms_law": {
      const valid = obs.readings;
      const distinct = new Set(valid.map((x) => x.volts)).size;
      const sameR = new Set(valid.map((x) => x.resistance)).size <= 1;
      if (!a.ammeterInSeries) return { success: false, status: "Put the ammeter in series with the resistor." };
      if (!a.voltmeterAcross) return { success: false, status: "Connect the voltmeter across (in parallel with) the resistor." };
      if (valid.length >= 3 && distinct >= 3 && sameR) return { success: true, status: "Three readings recorded. Compare V / I for each one." };
      return { success: false, status: `Meters are correct. Record readings at ${3 - Math.min(distinct, 3)} more battery voltage(s)${sameR ? "" : " with one resistor value"}.` };
    }
    case "circuits_dimmer":
      if (!a.bulbInSeriesWithRheostat) return { success: false, status: "Build one series loop: battery, rheostat, bulb and ammeter." };
      if (obs.maxBrightness - obs.minBrightness >= 0.4) return { success: true, status: "The rheostat controls the current, and so the brightness." };
      return { success: false, status: "Now slide the rheostat across its range and watch the bulb and the ammeter." };
    case "circuits_short": {
      if (r.parts.fu.blown) return { success: false, status: r.shortCircuit ? "Short circuit!" : "The fuse is blown, so the circuit is open. Find the fault, then replace the fuse." };
      if (r.parts.b1.lit) return { success: true, status: "The bulb glows and the fuse holds: the short circuit is gone." };
      return { success: false, status: "Close the switch and complete the loop through the bulb." };
    }
    default:
      return { success: false, status: "" };
  }
}
