/** Laboratory state: component pickup and placement, and the Physics, Chemistry and Biology stations. */
import { create } from "zustand";
import type { ComponentKind, TerminalId } from "../circuit/circuitTypes";
import { period } from "./simulations";

export type KitState = "available" | "held" | "placed";
export type Kit = Record<ComponentKind, KitState>;
export const KIT: ComponentKind[] = ["battery", "switch", "bulb"];
export const KIT_LABEL: Record<ComponentKind, string> = { battery: "6 V lab cell", switch: "knife switch", bulb: "bulb and holder" };
/** Where each part waits on the component shelf. */
export const SHELF_POS: Record<ComponentKind, [number, number, number]> = { battery: [-7.2, 0.985, 0.85], switch: [-7.2, 0.985, 1.55], bulb: [-7.2, 0.985, 2.5] };

export interface Reading {
  length: number;
  mass: number;
  seconds: number;
}

interface LabState {
  kit: Kit;
  length: number;
  mass: number;
  readings: Reading[];
  celsius: number;
  lifted: string | null;
  resetKit: (placed: boolean) => void;
  pickUp: (k: ComponentKind) => boolean;
  place: () => ComponentKind | null;
  putBack: () => void;
  setPendulum: (p: { length?: number; mass?: number }) => void;
  record: () => void;
  setCelsius: (c: number) => void;
  lift: (id: string | null) => void;
}

const all = (s: KitState): Kit => ({ battery: s, switch: s, bulb: s });
export const heldPart = (kit: Kit) => KIT.find((k) => kit[k] === "held") ?? null;
export const kitReady = (kit: Kit) => KIT.every((k) => kit[k] === "placed");
/** A terminal can be wired only when its component stands on the bench. */
export const terminalReady = (kit: Kit, t: TerminalId) => kit[t.split(".")[0] as ComponentKind] === "placed";

export const useLab = create<LabState>((set, get) => ({
  kit: all("available"),
  length: 0.6,
  mass: 0.2,
  readings: [],
  celsius: -15,
  lifted: null,
  resetKit: (placed) => set({ kit: all(placed ? "placed" : "available") }),
  pickUp: (k) => {
    const { kit } = get();
    if (heldPart(kit) || kit[k] !== "available") return false;
    set({ kit: { ...kit, [k]: "held" } });
    return true;
  },
  place: () => {
    const k = heldPart(get().kit);
    if (k) set({ kit: { ...get().kit, [k]: "placed" } });
    return k;
  },
  putBack: () => {
    const k = heldPart(get().kit);
    if (k) set({ kit: { ...get().kit, [k]: "available" } });
  },
  setPendulum: (p) => set(p),
  record: () => {
    const { length, mass, readings } = get();
    set({ readings: [...readings.filter((r) => r.length !== length || r.mass !== mass), { length, mass, seconds: period(length) }].slice(-8) });
  },
  setCelsius: (celsius) => set({ celsius }),
  lift: (lifted) => set({ lifted }),
}));
