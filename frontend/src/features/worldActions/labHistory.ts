/**
 * Undo for the laboratory. It watches the canonical stores, so a change counts the same whether it came from the mouse,
 * the keyboard form or the voice. Restoring writes an earlier state back; the circuit engine evaluates it again.
 */
import { useExperimentStore } from "../../store/experimentStore";
import type { Wire } from "../circuit/circuitTypes";
import { useExploration } from "../exploration/explorationStore";
import { KIT, useLab, type Kit } from "../lab/labStore";

export interface LabSnapshot {
  wires: Wire[];
  switchOn: boolean;
  demo: boolean;
  kit: Kit;
  length: number;
  mass: number;
  celsius: number;
  lifted: string | null;
}
const FIELDS = ["wires", "switchOn", "demo", "kit", "length", "mass", "celsius", "lifted"] as const;
/** Dragging a slider is one change. */
const DRAG_MS = 800;
const MAX = 50;

export const labSnapshot = (): LabSnapshot => {
  const x = useExperimentStore.getState();
  const l = useLab.getState();
  return { wires: x.wires, switchOn: x.switchOn, demo: x.demo, kit: l.kit, length: l.length, mass: l.mass, celsius: l.celsius, lifted: l.lifted };
};

let stack: LabSnapshot[] = [];
let last = labSnapshot();
let run = -1;
let paused = false;
let drag: { field: string; at: number } | null = null;

/** Parts placed only because a wire already reaches them (keyboard form): part of the wire's own change. */
const placedByWire = (from: LabSnapshot, to: LabSnapshot) =>
  KIT.every((k) => from.kit[k] === to.kit[k] || (to.kit[k] === "placed" && to.wires.some((w) => w.from.startsWith(k) || w.to.startsWith(k))));

function onChange() {
  if (paused) return;
  const now = labSnapshot();
  const token = useExperimentStore.getState().runToken;
  if (token !== run) return clearLabHistory(); // a mission (re)started
  const changed = FIELDS.filter((f) => now[f] !== last[f]);
  if (!changed.length) return;
  const before = last;
  last = now;
  if (changed.length === 1) {
    const f = changed[0];
    if (f === "lifted" && now.lifted === null) return; // closing the panel puts the model back; it is not an action
    if (f === "demo") return;
    if (f === "kit" && placedByWire(before, now)) return;
    if (f === "length" || f === "mass" || f === "celsius") {
      const t = Date.now();
      const same = drag?.field === f && t - drag.at < DRAG_MS;
      drag = { field: f, at: t };
      if (same) return;
    } else drag = null;
  }
  stack = [...stack, before].slice(-MAX);
}

export function clearLabHistory() {
  stack = [];
  drag = null;
  last = labSnapshot();
  run = useExperimentStore.getState().runToken;
}

/** Run several store changes as one undoable step (also ends any slider drag before and after). */
export function labStep<T>(fn: () => T): T {
  drag = null;
  const before = labSnapshot();
  paused = true;
  try {
    return fn();
  } finally {
    paused = false;
    if (useExperimentStore.getState().runToken !== run) clearLabHistory();
    else {
      last = labSnapshot();
      if (FIELDS.some((f) => last[f] !== before[f])) stack = [...stack, before].slice(-MAX);
    }
  }
}

/** Put the state before the last change back. Returns [before the undo, after it], or null when there is nothing to undo. */
export function undoLab(): [LabSnapshot, LabSnapshot] | null {
  const to = stack[stack.length - 1];
  if (!to) return null;
  const from = labSnapshot();
  paused = true;
  try {
    useExperimentStore.getState().restoreCircuit(to.wires, to.switchOn, to.demo);
    useLab.setState({ kit: to.kit, length: to.length, mass: to.mass, celsius: to.celsius, lifted: to.lifted });
    if (to.lifted !== from.lifted) useExploration.getState().inspect(to.lifted);
  } finally {
    paused = false;
  }
  stack = stack.slice(0, -1);
  drag = null;
  last = labSnapshot();
  return [from, last];
}

export const canUndoLab = () => stack.length > 0;

/** Start recording. Call the returned function when the laboratory closes. */
export function startLabHistory() {
  clearLabHistory();
  const stop = [useExperimentStore.subscribe(onChange), useLab.subscribe(onChange)];
  return () => {
    stop.forEach((s) => s());
    stack = [];
  };
}
