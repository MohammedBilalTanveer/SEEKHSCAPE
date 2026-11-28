/**
 * Scene layout in metres. The bench top surface is at y = BENCH_TOP.
 * Components are an enlarged "classroom kit" scale so they are easy to click.
 * Replacing procedural meshes with Blender GLBs only requires keeping these anchors.
 */
import type { TerminalId } from "./circuitTypes";

export type Vec3 = [number, number, number];

export const BENCH_TOP = 0.9;

export const COMPONENT_POSITIONS = {
  battery: [-0.36, BENCH_TOP, 0.0] as Vec3,
  switch: [0, BENCH_TOP, 0.2] as Vec3,
  bulb: [0.33, BENCH_TOP, 0.0] as Vec3,
};

/** Terminal anchor offsets relative to their component origin. */
export const TERMINAL_OFFSETS: Record<TerminalId, Vec3> = {
  "battery.pos": [-0.055, 0.215, 0],
  "battery.neg": [0.055, 0.215, 0],
  "switch.a": [-0.11, 0.05, 0],
  "switch.b": [0.11, 0.05, 0],
  "bulb.a": [-0.08, 0.06, 0.035],
  "bulb.b": [0.08, 0.06, 0.035],
};

const owner = (t: TerminalId) => COMPONENT_POSITIONS[t.split(".")[0] as keyof typeof COMPONENT_POSITIONS];

export function terminalWorldPosition(t: TerminalId): Vec3 {
  const base = owner(t);
  const off = TERMINAL_OFFSETS[t];
  return [base[0] + off[0], base[1] + off[1], base[2] + off[2]];
}

export const WIRE_COLORS = ["#d62828", "#1d3557", "#f4a261", "#2a9d8f", "#6d597a", "#e9c46a"];
