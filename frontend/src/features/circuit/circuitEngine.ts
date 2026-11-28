/**
 * Deterministic circuit engine. Pure functions only: no React, Three.js or Zustand.
 *
 * Supported topology: ONE battery, ONE bulb, ONE single-pole switch and any number of
 * ideal wires between their six named terminals.
 *  - Wires merge terminals into electrical nodes (union-find).
 *  - The bulb filament is always a conductive edge between bulb.a and bulb.b.
 *  - The switch is a conductive edge between switch.a and switch.b only when closed.
 *  - The bulb glows when the battery terminals are connected through the bulb and NOT
 *    also connected by a zero-resistance path (short circuit).
 * Limitations: no resistance/current/voltage values, no multiple batteries or bulbs.
 * The same input always produces the same output. Mirrored by backend circuit_service.py.
 */
import { TERMINAL_IDS, type AddWireResult, type CircuitResult, type TerminalId, type Wire } from "./circuitTypes";

type Edge = readonly [TerminalId, TerminalId];
const BULB: Edge = ["bulb.a", "bulb.b"];
const SWITCH: Edge = ["switch.a", "switch.b"];

const isTerminal = (value: string): value is TerminalId => (TERMINAL_IDS as readonly string[]).includes(value);
const pairKey = (a: string, b: string) => [a, b].sort().join("|");

/** Drop self-connections, unknown terminals and duplicate wires (order-insensitive). */
export function normaliseWires(wires: Wire[]): Wire[] {
  const seen = new Set<string>();
  return wires.filter((w) => {
    if (w.from === w.to || !isTerminal(w.from) || !isTerminal(w.to)) return false;
    const key = pairKey(w.from, w.to);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function addWire(wires: Wire[], from: string, to: string, id: string): AddWireResult {
  if (!isTerminal(from) || !isTerminal(to)) return { ok: false, wires, reason: "unknown_terminal" };
  if (from === to) return { ok: false, wires, reason: "self_connection" };
  if (wires.some((w) => pairKey(w.from, w.to) === pairKey(from, to))) return { ok: false, wires, reason: "duplicate" };
  const wire: Wire = { id, from, to };
  return { ok: true, wires: [...wires, wire], wire };
}

export function removeWire(wires: Wire[], id: string): Wire[] {
  return wires.filter((w) => w.id !== id);
}

function nodeMap(wires: Wire[]): Record<TerminalId, TerminalId> {
  const parent = Object.fromEntries(TERMINAL_IDS.map((t) => [t, t])) as Record<TerminalId, TerminalId>;
  const find = (t: TerminalId): TerminalId => {
    while (parent[t] !== t) {
      parent[t] = parent[parent[t]];
      t = parent[t];
    }
    return t;
  };
  for (const w of wires) parent[find(w.from)] = find(w.to);
  return Object.fromEntries(TERMINAL_IDS.map((t) => [t, find(t)])) as Record<TerminalId, TerminalId>;
}

function connected(node: Record<TerminalId, TerminalId>, edges: Edge[]): boolean {
  const adjacency = new Map<TerminalId, TerminalId[]>();
  const link = (a: TerminalId, b: TerminalId) => adjacency.set(a, [...(adjacency.get(a) ?? []), b]);
  for (const [a, b] of edges) {
    link(node[a], node[b]);
    link(node[b], node[a]);
  }
  const goal = node["battery.neg"];
  const stack = [node["battery.pos"]];
  const seen = new Set(stack);
  while (stack.length) {
    const current = stack.pop()!;
    if (current === goal) return true;
    for (const next of adjacency.get(current) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        stack.push(next);
      }
    }
  }
  return false;
}

/** BFS distance of every terminal from battery.pos over wires + conductive component edges. */
function terminalDistances(wires: Wire[], switchOn: boolean): Map<TerminalId, number> {
  const edges: Edge[] = [...wires.map((w) => [w.from, w.to] as const), BULB, ...(switchOn ? [SWITCH] : [])];
  const dist = new Map<TerminalId, number>([["battery.pos", 0]]);
  const queue: TerminalId[] = ["battery.pos"];
  while (queue.length) {
    const t = queue.shift()!;
    if (t === "battery.neg") continue; // current returns to the battery here
    for (const [a, b] of edges) {
      const next = a === t ? b : b === t ? a : null;
      if (next && !dist.has(next)) {
        dist.set(next, dist.get(t)! + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

export function evaluateCircuit(rawWires: Wire[], switchOn: boolean): CircuitResult {
  const wires = normaliseWires(rawWires);
  const node = nodeMap(wires);
  const used = new Set(wires.flatMap((w) => [w.from, w.to]));
  const missingConnections = TERMINAL_IDS.filter((t) => !used.has(t));

  const path = (includeBulb: boolean, switchClosed: boolean) =>
    connected(node, [...(includeBulb ? [BULB] : []), ...(switchClosed ? [SWITCH] : [])]);

  const shortCircuit = path(false, switchOn);
  const completeIfClosed = path(true, true) && !path(false, true);
  const bulbOn = path(true, switchOn) && !shortCircuit;
  const switchInSeries = completeIfClosed && !path(true, false);

  let status: CircuitResult["status"];
  if (wires.length === 0) status = "no_wires";
  else if (shortCircuit) status = "short_circuit";
  else if (bulbOn) status = "bulb_on";
  else if (completeIfClosed) status = "switch_open";
  else status = "incomplete";

  const currentFlow: Record<string, 1 | -1> = {};
  if (bulbOn) {
    const dist = terminalDistances(wires, switchOn);
    for (const w of wires) {
      const a = dist.get(w.from);
      const b = dist.get(w.to);
      if (a !== undefined && b !== undefined) currentFlow[w.id] = a <= b ? 1 : -1;
    }
  }

  return { isComplete: completeIfClosed || bulbOn, bulbOn, shortCircuit, switchInSeries, status, missingConnections, currentFlow };
}

/** Mission success for build/repair missions: the bulb glows AND the switch controls it. */
export const isExperimentSuccess = (result: CircuitResult) => result.bulbOn && result.switchInSeries;
