import { beforeEach, describe, expect, it } from "vitest";
import { heldPart, kitReady, terminalReady, useLab } from "./labStore";
import { particleSpeed, pendulumStep, period, phaseAt, RELEASE } from "./simulations";

describe("pendulum", () => {
  it("matches T = 2 pi sqrt(L / g) for small swings and is longer for longer strings", () => {
    for (const L of [0.2, 0.5, 1]) expect(period(L, 0.02)).toBeCloseTo(2 * Math.PI * Math.sqrt(L / 9.81), 2);
    expect(period(0.8) / period(0.2)).toBeCloseTo(2, 2);
  });
  it("conserves energy while it swings", () => {
    let th = RELEASE;
    let om = 0;
    for (let i = 0; i < 6000; i++) [th, om] = pendulumStep(th, om, 0.6, 1 / 120);
    expect(0.5 * 0.36 * om * om + 9.81 * 0.6 * (1 - Math.cos(th))).toBeCloseTo(9.81 * 0.6 * (1 - Math.cos(RELEASE)), 3);
  });
  it("gives the same reading whatever the mass", () => {
    const s = useLab.getState();
    s.setPendulum({ length: 0.5, mass: 0.1 });
    s.record();
    s.setPendulum({ mass: 0.5 });
    s.record();
    const r = useLab.getState().readings;
    expect(r).toHaveLength(2);
    expect(r[0].seconds).toBe(r[1].seconds);
  });
});

describe("states of matter", () => {
  it("changes state at 0 and 100 degrees and moves faster when hotter", () => {
    expect([-5, 0, 50, 99, 100].map(phaseAt)).toEqual(["solid", "liquid", "liquid", "liquid", "gas"]);
    expect(particleSpeed(100)).toBeGreaterThan(particleSpeed(0));
  });
});

describe("component pickup and placement", () => {
  beforeEach(() => useLab.getState().resetKit(false));
  it("carries one part at a time and only placed parts can be wired", () => {
    const s = useLab.getState;
    expect(s().pickUp("battery")).toBe(true);
    expect(s().pickUp("bulb")).toBe(false);
    expect(terminalReady(s().kit, "battery.pos")).toBe(false);
    expect(s().place()).toBe("battery");
    expect(terminalReady(s().kit, "battery.pos")).toBe(true);
    expect(s().place()).toBeNull();
    s().pickUp("bulb");
    s().putBack();
    expect(heldPart(s().kit)).toBeNull();
    for (const k of ["bulb", "switch"] as const) (s().pickUp(k), s().place());
    expect(kitReady(s().kit)).toBe(true);
  });
});
