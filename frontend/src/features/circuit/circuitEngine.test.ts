import { addWire, evaluateCircuit, isExperimentSuccess, removeWire } from "./circuitEngine";
import type { Wire } from "./circuitTypes";

const LOOP: Wire[] = [
  { id: "w1", from: "battery.pos", to: "switch.a" },
  { id: "w2", from: "switch.b", to: "bulb.a" },
  { id: "w3", from: "bulb.b", to: "battery.neg" },
];

describe("circuitEngine", () => {
  it("no wires -> incomplete and off", () => {
    const r = evaluateCircuit([], true);
    expect(r.status).toBe("no_wires");
    expect(r.bulbOn).toBe(false);
    expect(r.isComplete).toBe(false);
    expect(r.missingConnections).toHaveLength(6);
  });

  it("one missing connection -> incomplete and off", () => {
    const r = evaluateCircuit(LOOP.slice(0, 2), true);
    expect(r.status).toBe("incomplete");
    expect(r.bulbOn).toBe(false);
    expect(r.missingConnections).toEqual(["battery.neg", "bulb.b"]);
  });

  it("complete path with switch open -> complete but off", () => {
    const r = evaluateCircuit(LOOP, false);
    expect(r.status).toBe("switch_open");
    expect(r.isComplete).toBe(true);
    expect(r.bulbOn).toBe(false);
  });

  it("complete path with switch closed -> bulb on, switch in series", () => {
    const r = evaluateCircuit(LOOP, true);
    expect(r.status).toBe("bulb_on");
    expect(r.bulbOn).toBe(true);
    expect(isExperimentSuccess(r)).toBe(true);
  });

  it("removing a connection after success turns the bulb off", () => {
    expect(evaluateCircuit(removeWire(LOOP, "w2"), true).bulbOn).toBe(false);
  });

  it("rejects self and duplicate connections and ignores them in evaluation", () => {
    expect(addWire(LOOP, "bulb.a", "bulb.a", "x").ok).toBe(false);
    const dup = addWire(LOOP, "bulb.a", "switch.b", "x");
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.reason).toBe("duplicate");
    const messy: Wire[] = [...LOOP, { id: "d", from: "switch.a", to: "battery.pos" }, { id: "s", from: "bulb.a", to: "bulb.a" }];
    expect(evaluateCircuit(messy, true).bulbOn).toBe(true);
  });

  it("detects a short circuit and keeps the bulb off", () => {
    const r = evaluateCircuit([...LOOP, { id: "s", from: "battery.pos", to: "battery.neg" }], true);
    expect(r.shortCircuit).toBe(true);
    expect(r.bulbOn).toBe(false);
  });

  it("bulb without the switch glows but is not a mission success", () => {
    const r = evaluateCircuit(
      [
        { id: "a", from: "battery.pos", to: "bulb.a" },
        { id: "b", from: "bulb.b", to: "battery.neg" },
      ],
      false,
    );
    expect(r.bulbOn).toBe(true);
    expect(isExperimentSuccess(r)).toBe(false);
  });

  it("reports conventional current direction from + to -", () => {
    const reversed: Wire[] = [{ id: "r", from: "switch.a", to: "battery.pos" }, LOOP[1], LOOP[2]];
    const r = evaluateCircuit(reversed, true);
    expect(r.currentFlow).toEqual({ r: -1, w2: 1, w3: 1 });
  });

  it("is deterministic", () => {
    expect(evaluateCircuit(LOOP, true)).toEqual(evaluateCircuit(LOOP, true));
  });
});
