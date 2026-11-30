import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { feedback, MISSIONS } from "../../test/fixtures";

const apiMock = vi.hoisted(() => ({ createAttempt: vi.fn(), completeAttempt: vi.fn(), tutorFeedback: vi.fn() }));
vi.mock("../../api/client", () => ({ api: apiMock, ApiError: class extends Error {} }));

import { canComplete, useExperimentStore } from "../../store/experimentStore";
import { evaluateCircuit } from "../circuit/circuitEngine";
import { TERMINAL_IDS } from "../circuit/circuitTypes";
import { useExploration } from "../exploration/explorationStore";
import { useLab } from "../lab/labStore";
import { period, phaseAt } from "../lab/simulations";
import { CONTROLS, parseNumber, validate, type Controls } from "./common";
import { circuitLine, closeLabPanel, describeLab, labControls } from "./labActions";
import { labSnapshot, startLabHistory } from "./labHistory";

const x = () => useExperimentStore.getState();
const lab = () => useLab.getState();
const visits: string[] = [];
let act: Controls;
let stop: () => void;
const port = {
  bench: vi.fn(),
  openStation: (k: string, id: string) => {
    useExploration.getState().inspect(id);
    if (k === "biology") lab().lift(id);
  },
  visit: (id: string) => void visits.push(id),
};
const connect = (from: string, to: string) => act["lab.connect"](null, { from, to });
const LOOP = [["battery.pos", "switch.a"], ["switch.b", "bulb.a"], ["bulb.b", "battery.neg"]] as const;
const buildLoop = () => LOOP.forEach(([a, b]) => connect(a, b));

beforeEach(async () => {
  vi.clearAllMocks();
  apiMock.createAttempt.mockResolvedValue({ attempt_id: "att-1", mission_id: "electricity_01", started_at: "" });
  apiMock.completeAttempt.mockResolvedValue({ completed: true });
  apiMock.tutorFeedback.mockResolvedValue(feedback("understood"));
  visits.length = 0;
  useExploration.setState({ inspectingId: null, panel: "none", mode: "explore" });
  useExperimentStore.setState({ missions: MISSIONS, progress: {} });
  x().startMission("electricity_01");
  x().beginExperiment();
  useLab.setState({ length: 0.6, mass: 0.2, celsius: -15, readings: [], lifted: null });
  lab().resetKit(true);
  stop = startLabHistory();
  act = labControls(port as never);
  await Promise.resolve();
});
afterEach(() => stop());

describe("catalogue coverage", () => {
  it("has a handler for every science-lab control and no other", () => {
    expect(Object.keys(act).sort()).toEqual(CONTROLS.filter((c) => c.world_id === "science-lab").map((c) => c.id).sort());
  });
  it("every value of every control runs and answers with a status and a line", () => {
    for (const c of CONTROLS.filter((k) => k.world_id === "science-lab"))
      for (const v of c.values.length ? c.values : c.number ? c.number.map(String) : [null]) {
        const r = act[c.id](v, c.id === "lab.connect" || v === "between" ? { from: "battery.pos", to: "bulb.a" } : {});
        expect(r.say, `${c.id} ${v}`).toBeTruthy();
        expect(["completed", "rejected_invalid_state"], `${c.id} ${v}: ${r.say}`).toContain(r.status);
      }
  });
});

describe("lab.connect", () => {
  it.each(TERMINAL_IDS.flatMap((a) => TERMINAL_IDS.filter((b) => b !== a).map((b) => [a, b])))("connects %s to %s in the canonical store", (a, b) => {
    expect(connect(a, b).status).toBe("completed");
    expect(x().wires).toHaveLength(1);
    expect(x().wires[0]).toMatchObject({ from: a, to: b });
    expect(x().circuit).toEqual(evaluateCircuit(x().wires, false));
  });
  it("is idempotent in both directions", () => {
    connect("battery.pos", "switch.a");
    for (const [a, b] of [["battery.pos", "switch.a"], ["switch.a", "battery.pos"]]) {
      const r = connect(a, b);
      expect(r).toMatchObject({ status: "completed" });
      expect(r.say).toMatch(/already connected/);
    }
    expect(x().wires).toHaveLength(1);
  });
  it("refuses the same terminal, unknown terminals, other worlds' objects and extra arguments", () => {
    expect(connect("bulb.a", "bulb.a").status).toBe("rejected_invalid_state");
    for (const t of ["bulb.c", "drain", "__proto__", "constructor", ""]) {
      expect(connect("battery.pos", t).status).toBe("not_supported");
      expect(connect(t, "battery.pos").status).toBe("not_supported");
    }
    expect(act["lab.connect"](null, { from: "battery.pos", to: "bulb.a", color: "red" }).status).toBe("not_supported");
    expect(x().wires).toHaveLength(0);
  });
  it("asks for a missing terminal instead of guessing", () => {
    expect(act["lab.connect"](null, {})).toMatchObject({ status: "needs_clarification", say: expect.stringContaining("from") });
    expect(act["lab.connect"](null, { from: "bulb.a" })).toMatchObject({ status: "needs_clarification", say: expect.stringContaining("to") });
    expect(x().wires).toHaveLength(0);
  });
  it("needs both parts on the bench and free hands, and says what to do", () => {
    lab().resetKit(false);
    const r = connect("battery.pos", "bulb.a");
    expect(r).toMatchObject({ status: "rejected_invalid_state", next: expect.stringContaining("pick up the battery") });
    lab().resetKit(true);
    useLab.setState({ kit: { battery: "placed", bulb: "placed", switch: "held" } });
    expect(connect("battery.pos", "bulb.a")).toMatchObject({ status: "rejected_invalid_state", next: expect.stringContaining("place it") });
    expect(x().wires).toHaveLength(0);
  });
  it("matches what the mouse does: the same wires give the same circuit", () => {
    buildLoop();
    const byVoice = { wires: x().wires.map((w) => [w.from, w.to]), circuit: x().circuit.status };
    x().resetMission();
    x().clickTerminal("battery.pos");
    x().clickTerminal("switch.a");
    x().connect("switch.b", "bulb.a");
    x().connect("bulb.b", "battery.neg");
    expect({ wires: x().wires.map((w) => [w.from, w.to]), circuit: x().circuit.status }).toEqual(byVoice);
  });
});

describe("the bulb lights exactly when the engine says so", () => {
  const pairs = TERMINAL_IDS.flatMap((a, i) => TERMINAL_IDS.slice(i + 1).map((b) => [a, b] as const));
  it("truth table: every set of up to three wires, switch open and closed", () => {
    let on = 0;
    const sets: (readonly (typeof pairs)[number][])[] = [[]];
    pairs.forEach((p, i) => {
      sets.push([p]);
      pairs.slice(i + 1).forEach((q, j) => {
        sets.push([p, q]);
        pairs.slice(i + j + 2).forEach((r) => sets.push([p, q, r]));
      });
    });
    expect(sets).toHaveLength(1 + 15 + 105 + 455);
    for (const set of sets)
      for (const closed of [false, true]) {
        x().restoreCircuit(set.map(([from, to], i) => ({ id: `w${i}`, from, to })), closed, false);
        const says = act["lab.status"]().say;
        const truth = evaluateCircuit(x().wires, closed).bulbOn;
        expect(/^The bulb is on/.test(says)).toBe(truth);
        expect(describeLab().bulb).toBe(truth ? "on" : "off");
        if (truth) on++;
      }
    expect(on).toBeGreaterThan(0);
  });
  it("walks the mission: incomplete, switch open, on, off, short circuit", () => {
    expect(connect(...LOOP[0]).state).toMatch(/still incomplete/);
    connect(...LOOP[1]);
    expect(connect(...LOOP[2])).toMatchObject({ state: expect.stringMatching(/switch is open/), next: "Shall I close the switch?" });
    expect(act["lab.switch"]("close").state).toBe("The bulb is on, and the switch controls it.");
    expect(act["lab.switch"]("open").state).toMatch(/bulb is off/);
    expect(connect("battery.pos", "battery.neg").state).toMatch(/short circuit/);
    expect(act["lab.switch"]("close").state).toMatch(/bulb is off.*short circuit/);
    expect(x().circuit.bulbOn).toBe(false);
  });
  it("says when the bulb glows but the switch does not control it", () => {
    connect("battery.pos", "bulb.a");
    expect(connect("bulb.b", "battery.neg").state).toBe("The bulb is on, but the switch does not control it yet.");
    expect(circuitLine(x().circuit)).toMatch(/does not control/);
  });
});

describe("lab.switch", () => {
  it("is idempotent and reads the store back", () => {
    expect(act["lab.switch"]("open").say).toBe("The switch is already open.");
    expect(act["lab.switch"]("close").say).toBe("The switch is now closed.");
    expect(act["lab.switch"]("close").say).toBe("The switch is already closed.");
    expect(x().switchOn).toBe(true);
  });
  it("needs the switch on the bench, and refuses other values", () => {
    expect(act["lab.switch"]("toggle").status).toBe("not_supported");
    expect(act["lab.switch"](null).status).toBe("needs_clarification");
    lab().resetKit(false);
    expect(act["lab.switch"]("close").status).toBe("rejected_invalid_state");
    expect(x().switchOn).toBe(false);
  });
});

describe("lab.disconnect", () => {
  it("removes the last wire, then the one between two terminals in either order", () => {
    buildLoop();
    expect(act["lab.disconnect"]("last").say).toMatch(/bulb right terminal to battery negative terminal/);
    expect(act["lab.disconnect"]("between", { from: "switch.a", to: "battery.pos" }).status).toBe("completed");
    expect(x().wires.map((w) => [w.from, w.to])).toEqual([["switch.b", "bulb.a"]]);
  });
  it("asks for missing ends and refuses a wire that is not there", () => {
    expect(act["lab.disconnect"]("last").status).toBe("rejected_invalid_state");
    buildLoop();
    expect(act["lab.disconnect"]("between").say).toMatch(/start from/);
    expect(act["lab.disconnect"]("between", { from: "bulb.a" }).status).toBe("needs_clarification");
    expect(act["lab.disconnect"]("between", { from: "bulb.a", to: "bulb.b" })).toMatchObject({ status: "rejected_invalid_state", next: expect.stringContaining("switch right terminal to bulb left terminal") });
    expect(act["lab.disconnect"]("between", { from: "bulb.a", to: "nowhere" }).status).toBe("not_supported");
    expect(x().wires).toHaveLength(3);
  });
});

describe("lab.pick and lab.place", () => {
  it("carries one part at a time", () => {
    lab().resetKit(false);
    expect(act["lab.place"]().status).toBe("rejected_invalid_state");
    expect(act["lab.pick"]("battery").status).toBe("completed");
    expect(act["lab.pick"]("battery").say).toMatch(/already holding/);
    expect(act["lab.pick"]("bulb").status).toBe("rejected_invalid_state");
    expect(act["lab.place"]().state).toMatch(/Still on the shelf: knife switch, bulb and holder/);
    expect(act["lab.pick"]("battery").say).toMatch(/already on the bench/);
    for (const k of ["switch", "bulb"]) (act["lab.pick"](k), act["lab.place"]());
    expect(lab().kit).toEqual({ battery: "placed", switch: "placed", bulb: "placed" });
    expect(act["lab.place"]()).toMatchObject({ status: "rejected_invalid_state", state: "Everything is already on the bench." });
    expect(act["lab.pick"]("motor").status).toBe("not_supported");
  });
});

describe("lab.undo", () => {
  const undoable: [string, () => unknown][] = [
    ["connect", () => connect("battery.pos", "switch.a")],
    ["switch", () => act["lab.switch"]("close")],
    ["disconnect", () => act["lab.disconnect"]("last")],
    ["length", () => act["physics.length"]("35")],
    ["mass", () => act["physics.mass"]("300")],
    ["temperature", () => act["chemistry.temperature"]("60")],
    ["particle state", () => act["chemistry.state"]("gas")],
    ["cell part", () => act["biology.part"]("nucleus")],
    ["demo", () => act["lab.demo"]()],
    ["mouse wire", () => (x().clickTerminal("bulb.a"), x().clickTerminal("battery.neg"))],
    ["mouse switch", () => x().toggleSwitch()],
  ];
  it.each(undoable)("restores the exact state before: %s", (_n, change) => {
    connect("battery.neg", "bulb.b");
    const before = labSnapshot();
    const circuit = x().circuit;
    change();
    expect(labSnapshot()).not.toEqual(before);
    expect(act["lab.undo"]().status).toBe("completed");
    expect(labSnapshot()).toEqual(before);
    expect(labSnapshot().wires).toBe(before.wires);
    expect(x().circuit).toEqual(circuit);
  });
  it("picks and placements too", () => {
    lab().resetKit(false);
    const empty = labSnapshot();
    act["lab.pick"]("bulb");
    const held = labSnapshot();
    act["lab.place"]();
    act["lab.undo"]();
    expect(labSnapshot()).toEqual(held);
    expect(act["lab.undo"]().state).toMatch(/On the bench now: nothing/);
    expect(labSnapshot()).toEqual(empty);
  });
  it("walks back step by step, and refuses when nothing is left", () => {
    const states = [labSnapshot()];
    for (const [a, b] of LOOP) (connect(a, b), states.push(labSnapshot()));
    act["lab.switch"]("close");
    while (states.length) {
      expect(act["lab.undo"]().status).toBe("completed");
      expect(labSnapshot()).toEqual(states.pop());
    }
    expect(act["lab.undo"]().status).toBe("rejected_invalid_state");
  });
  it("a refused or repeated command adds no step", () => {
    connect("battery.pos", "switch.a");
    connect("battery.pos", "switch.a");
    connect("battery.pos", "battery.pos");
    act["lab.switch"]("open");
    act["lab.undo"]();
    expect(x().wires).toHaveLength(0);
    expect(act["lab.undo"]().status).toBe("rejected_invalid_state");
  });
  it("two voice values in a row are two steps; a slider drag is one; a reset forgets everything", () => {
    act["physics.length"]("40");
    act["physics.length"]("80");
    act["lab.undo"]();
    expect(lab().length).toBe(0.4);
    for (const v of [5, 10, 15, 20]) lab().setCelsius(v);
    act["lab.undo"]();
    expect(lab().celsius).toBe(-15);
    act["lab.reset"]();
    expect(act["lab.undo"]().status).toBe("rejected_invalid_state");
  });
  it("parts placed by the keyboard form belong to its wire", () => {
    lab().resetKit(false);
    const before = labSnapshot();
    x().connect("battery.pos", "bulb.a");
    useLab.setState({ kit: { battery: "placed", bulb: "placed", switch: "available" } }); // what App does after the form
    act["lab.undo"]();
    expect(labSnapshot()).toEqual(before);
  });
});

describe("lab.demo", () => {
  it("builds the real loop, says it is a demonstration and invites the learner", () => {
    lab().resetKit(false);
    connect("battery.pos", "battery.neg");
    const r = act["lab.demo"]();
    expect(r).toMatchObject({ status: "completed", say: expect.stringMatching(/^This is a demonstration/), state: expect.stringMatching(/bulb is on.*does not count/), next: expect.stringMatching(/Now you try/) });
    expect(x().circuit).toMatchObject({ bulbOn: true, switchInSeries: true });
    expect(describeLab().demonstration).toMatch(/not counted/);
  });
  it("clears a short circuit and keeps the useful wires", () => {
    connect("battery.pos", "battery.neg");
    connect("switch.a", "battery.pos");
    const keep = x().wires[1];
    act["lab.demo"]();
    expect(x().circuit.bulbOn).toBe(true);
    expect(x().wires).toContain(keep);
    expect(x().wires).toHaveLength(3);
  });
  it("never completes a mission, whatever the learner says or finishes", async () => {
    act["lab.demo"]();
    expect(x().experimentSolved).toBe(false);
    expect(canComplete(x(), feedback("understood"), true)).toBe(false);
    await x().submitExplanation("The current flows round the closed circuit");
    expect(apiMock.tutorFeedback.mock.calls[0][0].attempt_id).toBeNull();
    await x().finishMission(true);
    expect(apiMock.completeAttempt).not.toHaveBeenCalled();
    expect(x()).toMatchObject({ phase: "experiment", progress: {}, completion: null });
  });
  it("working the demonstrated circuit by hand does not make it count", async () => {
    act["lab.demo"]();
    x().toggleSwitch();
    x().toggleSwitch();
    x().deleteWire(x().wires[0].id);
    x().connect("battery.pos", "switch.a");
    expect(x().circuit.bulbOn).toBe(true);
    expect(x().experimentSolved).toBe(false);
    await x().submitExplanation("The current flows round the closed circuit");
    expect(apiMock.completeAttempt).not.toHaveBeenCalled();
  });
  it("after a reset the learner's own circuit counts", async () => {
    act["lab.demo"]();
    expect(act["lab.reset"]().state).toMatch(/no wires.*switch is open.*bulb is off/i);
    expect(x()).toMatchObject({ demo: false, wires: [], switchOn: false });
    await Promise.resolve();
    buildLoop();
    act["lab.switch"]("close");
    expect(x().experimentSolved).toBe(true);
    await x().submitExplanation("The current flows round the closed circuit");
    expect(apiMock.tutorFeedback.mock.calls[0][0].attempt_id).toBe("att-1");
    expect(apiMock.completeAttempt).toHaveBeenCalledTimes(1);
    expect(x().phase).toBe("complete");
  });
  it("undoing it restores counting, but not an explanation given during it", async () => {
    connect(...LOOP[0]);
    act["lab.demo"]();
    await x().submitExplanation("The current flows round the closed circuit");
    expect(x().feedback).not.toBeNull();
    expect(act["lab.undo"]().state).toMatch(/your own work counts again/);
    expect(x()).toMatchObject({ demo: false, feedback: null });
    expect(x().wires).toHaveLength(1);
    buildLoop();
    act["lab.switch"]("close");
    expect(x().experimentSolved).toBe(true);
    expect(canComplete(x(), null, true)).toBe(false);
  });
  it("a reply about the demonstration that arrives after the reset is dropped", async () => {
    let answer: (v: unknown) => void = () => undefined;
    apiMock.tutorFeedback.mockImplementationOnce(() => new Promise((r) => (answer = r)));
    act["lab.demo"]();
    const sent = x().submitExplanation("The current flows round the closed circuit");
    act["lab.reset"]();
    answer(feedback("understood"));
    await sent;
    expect(x()).toMatchObject({ feedback: null, tutorStatus: "idle" });
  });
  it("does nothing when the learner's circuit already works, and does not mark it", () => {
    buildLoop();
    act["lab.switch"]("close");
    expect(act["lab.demo"]().say).toMatch(/already works/);
    expect(x()).toMatchObject({ demo: false, experimentSolved: true });
  });
  it("is idempotent", () => {
    act["lab.demo"]();
    const s = labSnapshot();
    expect(act["lab.demo"]().say).toMatch(/already on the bench/);
    expect(labSnapshot()).toEqual(s);
  });
  it("refuses before a mission is loaded and after it is complete", () => {
    useExperimentStore.setState({ phase: "complete" });
    expect(act["lab.demo"]().status).toBe("rejected_invalid_state");
    useExperimentStore.setState({ missionId: null, phase: "landing" });
    expect(act["lab.demo"]().status).toBe("rejected_invalid_state");
    expect(act["lab.reset"]().status).toBe("rejected_invalid_state");
    expect(x().wires).toHaveLength(0);
  });
});

describe("stations", () => {
  it.each(["solid", "liquid", "gas"])("chemistry.state %s", (s) => {
    expect(act["chemistry.state"](s).state).toContain(s);
    expect(phaseAt(lab().celsius)).toBe(s);
    expect(useExploration.getState().inspectingId).toBe("chemistry");
  });
  it.each([
    ["chemistry.temperature", "-20", "120", () => lab().celsius, 1],
    ["physics.length", "20", "100", () => lab().length, 100],
    ["physics.mass", "100", "500", () => lab().mass, 1000],
  ] as const)("%s accepts its bounds and refuses everything outside or not a plain number", (id, min, max, read, scale) => {
    for (const v of [min, max]) {
      expect(act[id](v).status).toBe("completed");
      expect(read() * scale).toBeCloseTo(Number(v), 6);
      expect(act[id](v).say).toMatch(/already/);
    }
    const before = read();
    for (const bad of [String(Number(min) - 1), String(Number(max) + 1), String(Number(max) + 0.01), "NaN", "Infinity", "-Infinity", "1e2", "0x40", "fifty", "60; drop", "99999999999999999999"])
      expect(act[id](bad).status, bad).toBe("rejected_invalid_state");
    for (const none of ["", " ", null, undefined]) expect(act[id](none).status).toBe("needs_clarification");
    expect(read()).toBe(before);
  });
  it("times a swing with the simulation's own period and reports the reading", () => {
    act["physics.length"]("50");
    act["physics.mass"]("500");
    const r = act["physics.time"]();
    expect(r.say).toContain(period(0.5).toFixed(2));
    expect(r.state).toBe("The pendulum is 50 centimetres long and the bob is 500 grams.");
    expect(lab().readings).toHaveLength(1);
    act["physics.time"]();
    expect(lab().readings).toHaveLength(1);
    expect(visits).toEqual(expect.arrayContaining(["pendulum:length", "pendulum:mass", "pendulum:record"]));
    expect(describeLab().reading).toContain("50 cm, 500 g");
  });
  it.each(["wall", "membrane", "nucleus", "vacuole", "chloroplast", "mitochondrion"])("biology.part %s lifts the registered part", (p) => {
    expect(act["biology.part"](p).status).toBe("completed");
    expect(lab().lifted).toBe(`cell:${p}`);
  });
});

describe("describe, panels and validation", () => {
  it("stays within 12 keys of 200 characters, even with every wire and panel", () => {
    act["physics.time"]();
    lab().resetKit(true);
    for (const a of TERMINAL_IDS) for (const b of TERMINAL_IDS) if (a < b) connect(a, b);
    expect(x().wires).toHaveLength(15);
    x().setDemo(true);
    useExploration.getState().inspect("physics");
    const d = describeLab();
    expect(Object.keys(d).length).toBeLessThanOrEqual(12);
    for (const v of Object.values(d)) expect(v.length).toBeLessThanOrEqual(200);
    expect(d).toEqual(describeLab());
  });
  it("closes the topmost panel only", () => {
    expect(closeLabPanel()).toBe(false);
    useExploration.getState().openPanel("mission");
    expect(closeLabPanel()).toBe(true);
    useExploration.getState().inspect("physics");
    useExploration.getState().setMode("pause");
    expect(closeLabPanel()).toBe(true);
    expect(useExploration.getState()).toMatchObject({ mode: "explore", inspectingId: "physics" });
    expect(closeLabPanel()).toBe(true);
    expect(useExploration.getState()).toMatchObject({ inspectingId: null, panel: "none" });
    expect(closeLabPanel()).toBe(false);
    useExperimentStore.setState({ phase: "complete" });
    expect(closeLabPanel()).toBe(true);
    expect(x().phase).toBe("experiment");
  });
  it("parses only plain decimals", () => {
    expect(["50", " 50 ", "-3.5"].map(parseNumber)).toEqual([50, 50, -3.5]);
    expect(["", "5.", ".5", "+5", "1e5", "Infinity", null].map(parseNumber)).toEqual([null, null, null, null, null, null, null]);
  });
  it("validates against every catalogue entry", () => {
    for (const c of CONTROLS) {
      if (c.values.length) expect(validate(c, "no-such-value", {})?.status).toBe("not_supported");
      expect(validate(c, c.values[0] ?? (c.number ? String(c.number[0]) : null), { hack: "1" })?.status, c.id).toBe("not_supported");
    }
  });
  it("a crash in a handler is reported, not thrown", () => {
    const broken = labControls({ ...port, openStation: () => { throw new Error("scene"); } } as never);
    expect(broken["physics.time"]().status).toBe("failed_recoverable");
  });
});
