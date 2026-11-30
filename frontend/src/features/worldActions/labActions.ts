/**
 * Voice handlers of the science laboratory. They call the same store functions as the mouse and the keyboard form; the
 * circuit engine decides what the bulb does, and every line is built from the state read back afterwards.
 */
import { useExperimentStore } from "../../store/experimentStore";
import { isExperimentSuccess } from "../circuit/circuitEngine";
import { TERMINAL_IDS, TERMINAL_LABELS, type CircuitResult, type ComponentKind, type TerminalId, type Wire } from "../circuit/circuitTypes";
import type { ActionResult } from "../conversation/worldActions";
import { useExploration } from "../exploration/explorationStore";
import { heldPart, KIT, KIT_LABEL, kitReady, terminalReady, useLab } from "../lab/labStore";
import { CELL_PARTS, phaseAt } from "../lab/simulations";
import { closeTopPanel, compact, done, guard, parseNumber, rejected, clarify, unsupported, failed, type Handlers } from "./common";
import { labStep, undoLab, type LabSnapshot } from "./labHistory";

export interface LabPort {
  /** Show the electricity bench in the panels. */
  bench: () => void;
  /** Open a station exactly as walking up to it does, without moving the player and without speaking. */
  openStation: (station: "physics" | "chemistry" | "biology", inspectId: string, title: string) => void;
  visit: (id: string) => void;
}

const x = () => useExperimentStore.getState();
const lab = () => useLab.getState();
const name = (t: TerminalId) => TERMINAL_LABELS[t].replace("+ terminal", "positive terminal").replace("- terminal", "negative terminal").replace(/^./, (c) => c.toLowerCase());
const isTerminal = (t: string | undefined): t is TerminalId => TERMINAL_IDS.includes(t as TerminalId);
const joins = (w: Wire, a: TerminalId, b: TerminalId) => (w.from === a && w.to === b) || (w.from === b && w.to === a);
const wireText = (w: Wire) => `${name(w.from)} to ${name(w.to)}`;
const countWires = (n: number) => (n === 0 ? "There are no wires." : n === 1 ? "There is one wire." : `There are ${n} wires.`);
const stateName = { solid: "solid (ice)", liquid: "liquid (water)", gas: "gas (steam)" } as const;
const grams = (kg: number) => Math.round(kg * 1e5) / 100;
const centimetres = (m: number) => Math.round(m * 1e4) / 100;

/** What the bulb does and why, from the engine's result only. */
export function circuitLine(c: CircuitResult): string {
  switch (c.status) {
    case "no_wires":
      return "The bulb is off: there are no wires yet.";
    case "short_circuit":
      return "The bulb is off: this is a short circuit, because the battery terminals are joined without going through the bulb.";
    case "bulb_on":
      return c.switchInSeries ? "The bulb is on, and the switch controls it." : "The bulb is on, but the switch does not control it yet.";
    case "switch_open":
      return "The loop is complete, but the switch is open, so the bulb is off.";
    default:
      return c.missingConnections.length
        ? `The bulb is off: the circuit is still incomplete. The ${name(c.missingConnections[0])} has no wire.`
        : "The bulb is off: the circuit is still incomplete. The wires do not make one loop through the battery and the bulb.";
  }
}
const circuitNow = () => circuitLine(x().circuit);
const switchText = () => (x().switchOn ? "closed" : "open");
const DEMO_NOTE = "This is my demonstration, so it does not count for your mission.";

/** The parts a wire needs on the bench first, as in the 3D scene. */
function notReady(...terminals: TerminalId[]): ActionResult | null {
  const { kit } = lab();
  const held = heldPart(kit);
  if (held) return rejected(`You are holding the ${KIT_LABEL[held]}.`, "No wire was changed.", "Place it on the bench first. Say: place it.");
  const t = terminals.find((id) => !terminalReady(kit, id));
  if (!t) return null;
  const part = t.split(".")[0] as ComponentKind;
  return rejected(`The ${KIT_LABEL[part]} is not on the bench yet.`, "No wire was changed.", `Say: pick up the ${part}, and then: place it.`);
}

/** The canonical loop: one closed path through the battery, the switch and the bulb. */
const DEMO_LOOP: [TerminalId, TerminalId][] = [
  ["battery.pos", "switch.a"],
  ["switch.b", "bulb.a"],
  ["bulb.b", "battery.neg"],
];

function undoText([from, to]: [LabSnapshot, LabSnapshot]): string {
  const parts: string[] = [];
  if (from.wires !== to.wires || from.switchOn !== to.switchOn) parts.push(`${countWires(to.wires.length)} The switch is ${to.switchOn ? "closed" : "open"}. ${circuitNow()}`);
  if (KIT.some((k) => from.kit[k] !== to.kit[k])) {
    const held = heldPart(to.kit);
    parts.push(held ? `You are holding the ${KIT_LABEL[held]} again.` : `On the bench now: ${KIT.filter((k) => to.kit[k] === "placed").map((k) => KIT_LABEL[k]).join(", ") || "nothing"}.`);
  }
  if (from.length !== to.length) parts.push(`The pendulum is ${centimetres(to.length)} centimetres long again.`);
  if (from.mass !== to.mass) parts.push(`The bob's mass is ${grams(to.mass)} grams again.`);
  if (from.celsius !== to.celsius) parts.push(`The chamber is at ${to.celsius} degrees Celsius again: ${stateName[phaseAt(to.celsius)]}.`);
  if (from.lifted !== to.lifted) parts.push(to.lifted ? `The lifted part is the ${CELL_PARTS.find((p) => p.id === to.lifted)?.label} again.` : "The part is back in the cell model.");
  if (from.demo && !to.demo) parts.push("My demonstration is gone, so your own work counts again.");
  return parts.join(" ");
}

export function labHandlers(port: LabPort): Handlers {
  const setChamber = (celsius: number) => {
    const before = lab().celsius;
    labStep(() => lab().setCelsius(celsius));
    port.openStation("chemistry", "chemistry", "The particle chamber");
    const now = lab().celsius;
    return done(`The chamber is ${before === now ? "already" : "now"} at ${now} degrees Celsius.`, `The model shows water as a ${stateName[phaseAt(now)]}.`, "Watch how the particles move.");
  };
  const setPendulum = (key: "length" | "mass", v: number) => {
    const before = lab()[key];
    labStep(() => lab().setPendulum({ [key]: v }));
    port.openStation("physics", "physics", "The pendulum station");
    if (before !== v) port.visit(`pendulum:${key}`);
    const now = key === "length" ? `${centimetres(lab().length)} centimetres long` : `${grams(lab().mass)} grams`;
    return done(`The ${key === "length" ? "pendulum is" : "bob's mass is"} ${before === v ? "already" : "now"} ${now}.`, undefined, "Shall we time one swing?");
  };

  return {
    "lab.switch": (value) => {
      port.bench();
      if (lab().kit.switch !== "placed") return rejected("The switch is not on the bench yet.", `It is ${switchText()}.`, "Say: pick up the switch, and then: place it.");
      const close = value === "close";
      const already = x().switchOn === close;
      if (!already) x().toggleSwitch();
      if (x().switchOn !== close) return failed("The switch did not move. Please try again.");
      return done(`The switch is ${already ? "already" : "now"} ${switchText()}.`, circuitNow());
    },
    "lab.connect": (_v, { from, to }) => {
      port.bench();
      if (!isTerminal(from) || !isTerminal(to)) return unsupported("There is no such terminal on this bench.", "No wire was added.");
      if (from === to) return rejected("A wire needs two different terminals.", "No wire was added.", "Which other terminal shall I connect it to?");
      const there = () => x().wires.some((w) => joins(w, from, to));
      if (there()) return done(`The ${name(from)} and the ${name(to)} are already connected.`, circuitNow());
      const blocked = notReady(from, to);
      if (blocked) return blocked;
      x().connect(from, to);
      if (!there()) return failed(x().notice ?? "The wire could not be added. Please try again.");
      const c = x().circuit;
      return done(`Connected the ${name(from)} to the ${name(to)}.`, circuitNow(), c.status === "switch_open" ? "Shall I close the switch?" : c.status === "incomplete" ? "Which terminals shall I connect next?" : undefined);
    },
    "lab.disconnect": (value, { from, to }) => {
      port.bench();
      const { wires } = x();
      if (!wires.length) return rejected("There is no wire to remove.", circuitNow());
      let wire: Wire | undefined = wires[wires.length - 1];
      if (value === "between") {
        if (!from) return clarify("Which terminal does the wire start from?");
        if (!to) return clarify("Which terminal does the wire go to?");
        if (!isTerminal(from) || !isTerminal(to)) return unsupported("There is no such terminal on this bench.", "No wire was removed.");
        wire = wires.find((w) => joins(w, from, to));
        if (!wire) return rejected(`There is no wire between the ${name(from)} and the ${name(to)}.`, "Nothing was removed.", `The wires are: ${wires.map(wireText).join("; ")}.`);
      }
      const gone = wire;
      x().deleteWire(gone.id);
      if (x().wires.some((w) => w.id === gone.id)) return failed("The wire could not be removed. Please try again.");
      return done(`Removed the wire from the ${wireText(gone)}.`, `${countWires(x().wires.length)} ${circuitNow()}`);
    },
    "lab.undo": () => {
      const r = undoLab();
      if (!r) return rejected("There is nothing to undo.");
      return done("I undid the last change.", undoText(r));
    },
    "lab.pick": (value) => {
      port.bench();
      const k = value as ComponentKind;
      const { kit } = lab();
      const held = heldPart(kit);
      if (kit[k] === "held") return done(`You are already holding the ${KIT_LABEL[k]}.`, undefined, "Say: place it.");
      if (kit[k] === "placed") return done(`The ${KIT_LABEL[k]} is already on the bench.`);
      if (held) return rejected(`You are holding the ${KIT_LABEL[held]}.`, `The ${KIT_LABEL[k]} is still on the shelf.`, "Place it on the bench first. Say: place it.");
      lab().pickUp(k);
      if (lab().kit[k] !== "held") return failed(`I could not pick up the ${KIT_LABEL[k]}. Please try again.`);
      return done(`You are holding the ${KIT_LABEL[k]}.`, undefined, "Shall I place it on the bench?");
    },
    "lab.place": () => {
      port.bench();
      const held = heldPart(lab().kit);
      const waiting = () => KIT.filter((k) => lab().kit[k] === "available");
      if (!held) return rejected("You are not holding anything.", kitReady(lab().kit) ? "Everything is already on the bench." : undefined, waiting().length ? `Say: pick up the ${waiting()[0]}.` : undefined);
      lab().place();
      if (lab().kit[held] !== "placed") return failed(`I could not place the ${KIT_LABEL[held]}. Please try again.`);
      return done(`The ${KIT_LABEL[held]} is on the bench.`, waiting().length ? `Still on the shelf: ${waiting().map((k) => KIT_LABEL[k]).join(", ")}.` : "Everything is on the bench, so you can connect the wires.");
    },
    "lab.status": () => {
      const { wires, demo } = x();
      const missing = KIT.filter((k) => lab().kit[k] !== "placed").map((k) => KIT_LABEL[k]);
      return done(
        circuitNow(),
        [wires.length ? `Wires: ${wires.map(wireText).join("; ")}.` : countWires(0), `The switch is ${switchText()}.`, missing.length ? `Not on the bench yet: ${missing.join(", ")}.` : "", demo ? DEMO_NOTE : ""].filter(Boolean).join(" "),
      );
    },
    "lab.demo": () => {
      port.bench();
      if (!x().missionId) return rejected("The experiment is still loading.", undefined, "Please ask me again in a moment.");
      if (x().phase === "complete") return rejected("This mission is already complete.", undefined, "Start the next mission, or reset the experiment.");
      if (x().demo && isExperimentSuccess(x().circuit)) return done("My demonstration is already on the bench.", circuitNow(), "Now you try. Say: reset the experiment, and build it yourself.");
      if (isExperimentSuccess(x().circuit)) return done("Your circuit already works, so there is nothing to show.", circuitNow());
      labStep(() => {
        x().setDemo(true); // before the first change, so that no part of it counts
        const held = heldPart(lab().kit);
        if (held) lab().place();
        for (const k of KIT) if (lab().pickUp(k)) lab().place();
        for (const w of x().wires) if (!DEMO_LOOP.some(([a, b]) => joins(w, a, b))) x().deleteWire(w.id);
        for (const [a, b] of DEMO_LOOP) if (!x().wires.some((w) => joins(w, a, b))) x().connect(a, b);
        if (!x().switchOn) x().toggleSwitch();
      });
      if (!isExperimentSuccess(x().circuit)) return failed("My demonstration did not work.", circuitNow(), "Say undo to take it back.");
      return done(
        "This is a demonstration. I connected the battery's positive terminal to the switch, the switch to the bulb, and the bulb back to the battery's negative terminal, and I closed the switch.",
        `${circuitNow()} ${DEMO_NOTE}`,
        "Now you try: say reset the experiment, and build it yourself.",
      );
    },
    "lab.reset": () => {
      port.bench();
      if (!x().missionId) return rejected("The experiment is still loading.", undefined, "Please ask me again in a moment.");
      x().resetMission();
      return done("The experiment has been reset.", `${countWires(x().wires.length)} The switch is ${switchText()}. ${circuitNow()}`);
    },
    "chemistry.state": (value) => {
      const r = setChamber(value === "solid" ? -15 : value === "liquid" ? 25 : 110);
      return phaseAt(lab().celsius) === value ? r : failed("The chamber did not change. Please try again.");
    },
    "chemistry.temperature": (value) => setChamber(parseNumber(value)!),
    "physics.length": (value) => setPendulum("length", parseNumber(value)! / 100),
    "physics.mass": (value) => setPendulum("mass", parseNumber(value)! / 1000),
    "physics.time": () => {
      port.openStation("physics", "physics", "The pendulum station");
      lab().record();
      port.visit("pendulum:record");
      const r = lab().readings[lab().readings.length - 1];
      return done(`One full swing takes ${r.seconds.toFixed(2)} seconds.`, `The pendulum is ${centimetres(r.length)} centimetres long and the bob is ${grams(r.mass)} grams.`, "Change one thing, and time it again.");
    },
    "biology.part": (value) => {
      const part = CELL_PARTS.find((p) => p.id === `cell:${value}`);
      if (!part) return unsupported("That part is not in this cell model.");
      labStep(() => port.openStation("biology", part.id, part.label));
      if (lab().lifted !== part.id) return failed(`I could not lift out the ${part.label}. Please try again.`);
      return done(`${part.label}: ${part.job}.`, "That part is lifted out of the model.");
    },
  };
}

export const labControls = (port: LabPort) => guard("science-lab", labHandlers(port));

export function describeLab(): Record<string, string> {
  const s = x();
  const l = lab();
  const held = heldPart(l.kit);
  const reading = l.readings[l.readings.length - 1];
  return compact({
    bulb: s.circuit.bulbOn ? "on" : "off",
    switch: s.switchOn ? "closed" : "open",
    circuit: `${s.circuit.status}${s.circuit.bulbOn && !s.circuit.switchInSeries ? ", switch does not control the bulb" : ""}`,
    wires: s.wires.map((w) => `${w.from}-${w.to}`).join(", ") || "none",
    unwired: s.circuit.missingConnections.join(", "),
    on_bench: KIT.filter((k) => l.kit[k] === "placed").join(", ") || "nothing",
    holding: held ?? "",
    demonstration: s.demo ? "yes: not counted as the learner's work" : "",
    pendulum: `${centimetres(l.length)} cm, ${grams(l.mass)} g`,
    reading: reading ? `${reading.seconds.toFixed(2)} s at ${centimetres(reading.length)} cm, ${grams(reading.mass)} g` : "none yet",
    chamber: `${l.celsius} C, ${phaseAt(l.celsius)}`,
    inspected: useExploration.getState().inspectingId ?? "",
  });
}

/** The mission-complete card first, then the shared panels. */
export function closeLabPanel(): boolean {
  if (x().phase === "complete") {
    x().beginExperiment();
    return true;
  }
  return closeTopPanel();
}
