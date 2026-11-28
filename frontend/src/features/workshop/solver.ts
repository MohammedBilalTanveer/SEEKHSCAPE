/**
 * Circuit Workshop solver: deterministic DC nodal analysis for small classroom circuits.
 * Pure TypeScript (no React/Three). Mirrored by backend/app/services/workshop_solver.py.
 *
 * Simplified educational models (documented in the UI):
 *  - Battery: ideal EMF V with 0.5 ohm internal resistance (Norton equivalent).
 *  - Bulb: fixed 6 ohm resistor (a "6 V, 6 W" lamp); brightness = power / 6 W, capped at 1.
 *  - Resistor / rheostat: fixed resistance. Switch: 0.01 ohm closed, open = no element.
 *  - LED: piecewise-linear diode, forward voltage 2.0 V, 5 ohm on-resistance, conducts anode -> cathode only.
 *    Above 30 mA the LED is flagged "would burn out" (it is not destroyed in the model).
 *  - Fuse: 0.05 ohm; if |current| exceeds its rating it blows (open) and the circuit is re-solved.
 *  - Ammeter 0.05 ohm (reads current a -> b). Voltmeter 1 Mohm (reads V(a) - V(b)).
 *  - Wires are ideal and merge terminals into nodes. A 1e-9 S leak to ground keeps floating nodes solvable.
 * Terminals: `${partId}.a` / `${partId}.b`. Battery a=+, b=-. LED a=anode, b=cathode (swapped when reversed).
 */

export type PartKind = "battery" | "bulb" | "resistor" | "rheostat" | "led" | "switch" | "fuse" | "ammeter" | "voltmeter";

export interface Part {
  id: string;
  kind: PartKind;
  label: string;
  /** Volts for a battery; ohms for resistor/rheostat. */
  value?: number;
  closed?: boolean;
  reversed?: boolean;
  blown?: boolean;
  /** Fuse rating in amps. */
  rating?: number;
}

export interface WWire {
  id: string;
  from: string;
  to: string;
}

export interface PartResult {
  current: number; // a -> b, amps
  voltage: number; // V(a) - V(b), volts
  power: number;
  brightness: number; // 0..1 for bulbs/LEDs
  lit: boolean;
  overcurrent: boolean;
  blown: boolean;
  connected: boolean; // both terminals wired
}

export interface SolveResult {
  parts: Record<string, PartResult>;
  blownFuses: string[];
  shortCircuit: boolean;
  batteryCurrent: number;
  terminalVoltage: number;
}

export const MODEL = {
  BATTERY_R: 0.5,
  BULB_R: 6,
  BULB_P_FULL: 6,
  LED_VF: 2.0,
  LED_RON: 5,
  LED_MIN_A: 0.001,
  LED_MAX_A: 0.03,
  SWITCH_R: 0.01,
  FUSE_R: 0.05,
  AMMETER_R: 0.05,
  VOLTMETER_R: 1e6,
  SHORT_A: 4,
  GMIN: 1e-9,
} as const;

export const terminalsOf = (p: Part) => [`${p.id}.a`, `${p.id}.b`];

function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    [M[c], M[piv]] = [M[piv], M[c]];
    const d = M[c][c] || 1e-18;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-18));
}

export function solveCircuit(parts: Part[], wires: WWire[]): SolveResult {
  const terminals = parts.flatMap(terminalsOf);
  const known = new Set(terminals);
  const parent = new Map(terminals.map((t) => [t, t]));
  const find = (t: string): string => {
    let r = t;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(t, r);
    return r;
  };
  const used = new Set<string>();
  for (const w of wires) {
    if (w.from === w.to || !known.has(w.from) || !known.has(w.to)) continue;
    used.add(w.from).add(w.to);
    parent.set(find(w.from), find(w.to));
  }
  const nodeOf = (t: string) => find(t);
  const battery = parts.find((p) => p.kind === "battery");
  const ground = battery ? nodeOf(`${battery.id}.b`) : nodeOf(terminals[0] ?? "");
  const nodes = [...new Set(terminals.map(nodeOf))].filter((n) => n !== ground);
  const index = new Map(nodes.map((n, i) => [n, i]));

  const blown = new Set(parts.filter((p) => p.kind === "fuse" && p.blown).map((p) => p.id));
  const ledOn = new Map(parts.filter((p) => p.kind === "led").map((p) => [p.id, false]));
  const ends = (p: Part): [string, string] => {
    const [a, b] = terminalsOf(p);
    return p.kind === "led" && p.reversed ? [b, a] : [a, b];
  };

  const conductance = (p: Part): number | null => {
    switch (p.kind) {
      case "battery":
        return 1 / MODEL.BATTERY_R;
      case "bulb":
        return 1 / MODEL.BULB_R;
      case "resistor":
      case "rheostat":
        return 1 / Math.max(p.value ?? 10, 0.01);
      case "switch":
        return p.closed ? 1 / MODEL.SWITCH_R : null;
      case "fuse":
        return blown.has(p.id) ? null : 1 / MODEL.FUSE_R;
      case "ammeter":
        return 1 / MODEL.AMMETER_R;
      case "voltmeter":
        return 1 / MODEL.VOLTMETER_R;
      case "led":
        return ledOn.get(p.id) ? 1 / MODEL.LED_RON : MODEL.GMIN;
    }
  };

  let V: number[] = [];
  const volt = (t: string) => {
    const i = index.get(nodeOf(t));
    return i === undefined ? 0 : V[i];
  };

  for (let iter = 0; iter < 40; iter++) {
    const n = nodes.length;
    const G = Array.from({ length: n }, () => new Array(n).fill(0));
    const I = new Array(n).fill(0);
    nodes.forEach((_, i) => (G[i][i] += MODEL.GMIN));
    const stamp = (a: string, b: string, g: number) => {
      const ia = index.get(nodeOf(a));
      const ib = index.get(nodeOf(b));
      if (ia !== undefined) G[ia][ia] += g;
      if (ib !== undefined) G[ib][ib] += g;
      if (ia !== undefined && ib !== undefined) {
        G[ia][ib] -= g;
        G[ib][ia] -= g;
      }
    };
    const inject = (t: string, amps: number) => {
      const i = index.get(nodeOf(t));
      if (i !== undefined) I[i] += amps;
    };
    for (const p of parts) {
      const g = conductance(p);
      if (g === null) continue;
      const [a, b] = ends(p);
      stamp(a, b, g);
      if (p.kind === "battery") {
        inject(a, (p.value ?? 6) * g);
        inject(b, -(p.value ?? 6) * g);
      }
      if (p.kind === "led" && ledOn.get(p.id)) {
        inject(a, MODEL.LED_VF * g);
        inject(b, -MODEL.LED_VF * g);
      }
    }
    V = n ? solveLinear(G, I) : [];

    let changed = false;
    for (const p of parts) {
      if (p.kind === "led") {
        const [a, b] = ends(p);
        const vak = volt(a) - volt(b);
        const on = ledOn.get(p.id)!;
        if (!on && vak > MODEL.LED_VF + 1e-9) {
          ledOn.set(p.id, true);
          changed = true;
        } else if (on && (vak - MODEL.LED_VF) / MODEL.LED_RON < 0) {
          ledOn.set(p.id, false);
          changed = true;
        }
      }
    }
    if (changed) continue;
    // Fuses blow one at a time (largest overload first), then re-solve.
    let worst: { id: string; over: number } | null = null;
    for (const p of parts) {
      if (p.kind !== "fuse" || blown.has(p.id)) continue;
      const [a, b] = ends(p);
      const amps = Math.abs((volt(a) - volt(b)) / MODEL.FUSE_R);
      const over = amps / (p.rating ?? 1);
      if (over > 1 && (!worst || over > worst.over)) worst = { id: p.id, over };
    }
    if (worst) {
      blown.add(worst.id);
      continue;
    }
    break;
  }

  const results: Record<string, PartResult> = {};
  let batteryCurrent = 0;
  let terminalVoltage = 0;
  for (const p of parts) {
    const [a, b] = ends(p);
    const [ta, tb] = terminalsOf(p);
    const v = volt(a) - volt(b);
    const g = conductance(p);
    let current = 0;
    if (p.kind === "battery") current = ((p.value ?? 6) - v) / MODEL.BATTERY_R; // internal current b -> a, i.e. delivered out of +
    else if (p.kind === "led") current = ledOn.get(p.id) ? Math.max(0, (v - MODEL.LED_VF) / MODEL.LED_RON) : 0;
    else if (g !== null) current = v * g;
    const power = p.kind === "battery" ? 0 : Math.abs(v * current);
    const lit = p.kind === "bulb" ? power / MODEL.BULB_P_FULL > 0.05 : p.kind === "led" ? current >= MODEL.LED_MIN_A : false;
    const brightness = p.kind === "bulb" ? Math.min(1, power / MODEL.BULB_P_FULL) : p.kind === "led" ? Math.min(1, current / 0.02) : 0;
    if (p.kind === "battery") {
      batteryCurrent = current;
      terminalVoltage = v;
    }
    // Report LED readings in anode->cathode orientation; others in a->b terminal orientation.
    results[p.id] = {
      current: p.kind === "led" ? current : p.kind === "battery" ? current : current,
      voltage: p.kind === "led" ? v : volt(ta) - volt(tb),
      power,
      brightness: lit ? brightness : 0,
      lit,
      overcurrent: p.kind === "led" && current > MODEL.LED_MAX_A,
      blown: p.kind === "fuse" && blown.has(p.id),
      connected: used.has(ta) && used.has(tb),
    };
  }
  return {
    parts: results,
    blownFuses: [...blown],
    shortCircuit: batteryCurrent > MODEL.SHORT_A,
    batteryCurrent,
    terminalVoltage,
  };
}

const round = (x: number, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
export const fmtA = (a: number) => (Math.abs(a) < 0.1 ? `${round(a * 1000, 1)} mA` : `${round(a, 2)} A`);
export const fmtV = (v: number) => `${round(v, 2)} V`;
