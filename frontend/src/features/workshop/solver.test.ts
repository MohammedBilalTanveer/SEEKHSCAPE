import { checkMission, emptyObservations, getWorkshopMission } from "./missions";
import { MODEL, solveCircuit, type Part, type WWire } from "./solver";

const w = (pairs: [string, string][]): WWire[] => pairs.map(([from, to], i) => ({ id: `w${i}`, from, to }));
const bat = (v = 6): Part => ({ id: "bat", kind: "battery", label: "B", value: v });

describe("workshop solver", () => {
  it("single bulb: I = V / (R + r)", () => {
    const r = solveCircuit([bat(6), { id: "b1", kind: "bulb", label: "" }], w([["bat.a", "b1.a"], ["b1.b", "bat.b"]]));
    const expected = 6 / (MODEL.BULB_R + MODEL.BATTERY_R);
    expect(r.parts.b1.current).toBeCloseTo(expected, 4);
    expect(r.batteryCurrent).toBeCloseTo(expected, 4);
    expect(r.parts.b1.lit).toBe(true);
  });

  it("open circuit carries no current", () => {
    const r = solveCircuit([bat(6), { id: "b1", kind: "bulb", label: "" }], w([["bat.a", "b1.a"]]));
    expect(Math.abs(r.parts.b1.current)).toBeLessThan(1e-6);
    expect(r.parts.b1.lit).toBe(false);
    expect(r.parts.b1.connected).toBe(false);
  });

  it("series bulbs share voltage, parallel bulbs each get nearly the full voltage", () => {
    const parts: Part[] = [bat(6), { id: "b1", kind: "bulb", label: "" }, { id: "b2", kind: "bulb", label: "" }];
    const series = solveCircuit(parts, w([["bat.a", "b1.a"], ["b1.b", "b2.a"], ["b2.b", "bat.b"]]));
    expect(series.parts.b1.current).toBeCloseTo(6 / 12.5, 4);
    expect(series.parts.b1.voltage).toBeCloseTo(series.parts.b2.voltage, 6);
    const parallel = solveCircuit(parts, w([["bat.a", "b1.a"], ["bat.a", "b2.a"], ["b1.b", "bat.b"], ["b2.b", "bat.b"]]));
    expect(parallel.parts.b1.brightness).toBeGreaterThan(series.parts.b1.brightness * 2);
    expect(parallel.batteryCurrent).toBeCloseTo(6 / (3 + 0.5), 4);
  });

  it("LED conducts only forward, at Vf + I*Ron", () => {
    const parts: Part[] = [bat(6), { id: "r1", kind: "resistor", label: "", value: 150 }, { id: "led", kind: "led", label: "" }];
    const wires = w([["bat.a", "r1.a"], ["r1.b", "led.a"], ["led.b", "bat.b"]]);
    const fwd = solveCircuit(parts, wires);
    expect(fwd.parts.led.current).toBeCloseTo((6 - MODEL.LED_VF) / (150 + MODEL.LED_RON + MODEL.BATTERY_R), 5);
    expect(fwd.parts.led.lit).toBe(true);
    expect(fwd.parts.led.overcurrent).toBe(false);
    const rev = solveCircuit([parts[0], parts[1], { ...parts[2], reversed: true }], wires);
    expect(rev.parts.led.lit).toBe(false);
    expect(rev.parts.led.current).toBe(0);
  });

  it("LED without a resistor is flagged as overcurrent", () => {
    const r = solveCircuit([bat(6), { id: "led", kind: "led", label: "" }], w([["bat.a", "led.a"], ["led.b", "bat.b"]]));
    expect(r.parts.led.overcurrent).toBe(true);
  });

  it("ammeter in series reads the resistor current; voltmeter across reads its voltage (Ohm's law)", () => {
    const parts: Part[] = [bat(4.5), { id: "r1", kind: "resistor", label: "", value: 20 }, { id: "am", kind: "ammeter", label: "" }, { id: "vm", kind: "voltmeter", label: "" }];
    const r = solveCircuit(parts, w([["bat.a", "am.a"], ["am.b", "r1.a"], ["r1.b", "bat.b"], ["vm.a", "r1.a"], ["vm.b", "r1.b"]]));
    expect(r.parts.am.current).toBeCloseTo(r.parts.r1.current, 5);
    expect(r.parts.vm.voltage).toBeCloseTo(r.parts.r1.voltage, 4);
    expect(r.parts.vm.voltage / r.parts.am.current).toBeCloseTo(20, 2);
  });

  it("a short circuit blows the fuse and leaves the bulb dark", () => {
    const m = getWorkshopMission("circuits_short")!;
    const r = solveCircuit(m.parts, w(m.presetWires));
    expect(r.blownFuses).toEqual(["fu"]);
    expect(r.parts.b1.lit).toBe(false);
  });

  it("is deterministic", () => {
    const m = getWorkshopMission("circuits_short")!;
    expect(solveCircuit(m.parts, w(m.presetWires))).toEqual(solveCircuit(m.parts, w(m.presetWires)));
  });
});

describe("workshop mission checks", () => {
  it("LED mission: correct only with resistor and forward polarity", () => {
    const m = getWorkshopMission("circuits_led")!;
    const good = w([["bat.a", "r1.a"], ["r1.b", "led.a"], ["led.b", "bat.b"]]);
    expect(checkMission(m, m.parts, good, emptyObservations()).success).toBe(true);
    const reversed = m.parts.map((p) => (p.id === "led" ? { ...p, reversed: true } : p));
    expect(checkMission(m, reversed, good, emptyObservations()).status).toMatch(/reverse/);
    expect(checkMission(m, m.parts, w([["bat.a", "led.a"], ["led.b", "bat.b"]]), emptyObservations()).status).toMatch(/burn out/);
  });

  it("series/parallel mission requires series to have been observed", () => {
    const m = getWorkshopMission("circuits_series_parallel")!;
    const parallel = w([["bat.a", "b1.a"], ["bat.a", "b2.a"], ["b1.b", "bat.b"], ["b2.b", "bat.b"]]);
    expect(checkMission(m, m.parts, parallel, emptyObservations()).success).toBe(false);
    expect(checkMission(m, m.parts, parallel, { ...emptyObservations(), sawSeries: true }).success).toBe(true);
  });

  it("Ohm's law mission needs correct meters and three distinct readings", () => {
    const m = getWorkshopMission("circuits_ohms_law")!;
    const wires = w([["bat.a", "am.a"], ["am.b", "r1.a"], ["r1.b", "bat.b"], ["vm.a", "r1.a"], ["vm.b", "r1.b"]]);
    const readings = [1.5, 3, 4.5].map((v) => ({ volts: v, meterV: 0, meterI: 0, resistance: 20 }));
    expect(checkMission(m, m.parts, wires, { ...emptyObservations(), readings: readings.slice(0, 2) }).success).toBe(false);
    expect(checkMission(m, m.parts, wires, { ...emptyObservations(), readings }).success).toBe(true);
    const voltmeterInSeries = w([["bat.a", "vm.a"], ["vm.b", "r1.a"], ["r1.b", "bat.b"]]);
    expect(checkMission(m, m.parts, voltmeterInSeries, { ...emptyObservations(), readings }).success).toBe(false);
  });

  it("short-circuit mission passes after removing the short and replacing the fuse", () => {
    const m = getWorkshopMission("circuits_short")!;
    const fixed = w(m.presetWires.filter(([a, b]) => !(a === "sw.b" && b === "bat.b")));
    const fresh = m.parts.map((p) => (p.id === "fu" ? { ...p, blown: false } : p));
    expect(checkMission(m, fresh, fixed, emptyObservations()).success).toBe(true);
    expect(checkMission(m, fresh, w(m.presetWires), emptyObservations()).success).toBe(false);
  });
});
