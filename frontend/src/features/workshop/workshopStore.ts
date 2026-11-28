import { create } from "zustand";
import { api, ApiError } from "../../api/client";
import type { GuideFeedback } from "../../api/types";
import { anonymousClientId } from "../../store/experimentStore";
import { analyse, checkMission, emptyObservations, getWorkshopMission, type Observations, type Verdict } from "./missions";
import { solveCircuit, type Part, type SolveResult, type WWire } from "./solver";

type Phase = "briefing" | "experiment" | "complete";

export interface WorkshopState {
  missionId: string;
  phase: Phase;
  parts: Part[];
  wires: WWire[];
  result: SolveResult;
  verdict: Verdict;
  observations: Observations;
  pending: string | null;
  selectedWireId: string | null;
  notice: string | null;
  hintIndex: number;
  resetToken: number;
  explanation: string;
  prediction: string;
  feedback: GuideFeedback | null;
  tutorStatus: "idle" | "loading" | "error";
  tutorError: string | null;
  attemptId: string | null;
  saved: boolean | null;

  start: (missionId: string) => void;
  begin: () => void;
  clickTerminal: (t: string) => void;
  connect: (a: string, b: string) => boolean;
  deleteWire: (id: string) => void;
  selectWire: (id: string | null) => void;
  updatePart: (id: string, patch: Partial<Part>) => void;
  replaceFuse: () => void;
  recordReading: () => void;
  showHint: () => void;
  resetView: () => void;
  setExplanation: (t: string) => void;
  savePrediction: (t: string) => void;
  submitExplanation: (text?: string) => Promise<void>;
  finish: (anyway?: boolean) => Promise<void>;
}

let counter = 0;
const wid = () => `ww-${Date.now().toString(36)}-${++counter}`;
const key = (a: string, b: string) => [a, b].sort().join("|");

function evaluate(missionId: string, parts: Part[], wires: WWire[], prev: Observations) {
  const mission = getWorkshopMission(missionId)!;
  const result = solveCircuit(parts, wires);
  // Persist fuses that blew (they stay blown until replaced).
  const nextParts = result.blownFuses.length ? parts.map((p) => (result.blownFuses.includes(p.id) ? { ...p, blown: true } : p)) : parts;
  const a = analyse(mission, nextParts, result);
  const obs: Observations = { ...prev, readings: prev.readings };
  if (a.series) obs.sawSeries = true;
  if (a.bulbInSeriesWithRheostat) {
    const b = result.parts.b1.brightness;
    obs.minBrightness = Math.min(obs.minBrightness, b);
    obs.maxBrightness = Math.max(obs.maxBrightness, b);
  }
  return { parts: nextParts, result, observations: obs, verdict: checkMission(mission, nextParts, wires, obs) };
}

function fresh(missionId: string) {
  const m = getWorkshopMission(missionId)!;
  const parts = m.parts.map((p) => ({ ...p }));
  const wires = m.presetWires.map(([from, to]) => ({ id: wid(), from, to }));
  return { wires, ...evaluate(missionId, parts, wires, emptyObservations()) };
}

const toPayload = (s: WorkshopState) => ({
  mission_id: s.missionId,
  parts: s.parts.map((p) => ({ id: p.id, kind: p.kind, value: p.value ?? null, closed: p.closed ?? null, reversed: p.reversed ?? null, blown: p.blown ?? null })),
  wires: s.wires.map((w) => [w.from, w.to]),
  observations: { saw_series: s.observations.sawSeries, min_brightness: s.observations.minBrightness, max_brightness: s.observations.maxBrightness, readings: s.observations.readings },
});

export const useWorkshopStore = create<WorkshopState>((set, get) => ({
  missionId: "circuits_led",
  phase: "briefing",
  ...fresh("circuits_led"),
  pending: null,
  selectedWireId: null,
  notice: null,
  hintIndex: -1,
  resetToken: 0,
  explanation: "",
  prediction: "",
  feedback: null,
  tutorStatus: "idle",
  tutorError: null,
  attemptId: null,
  saved: null,

  start: (missionId) => {
    if (!getWorkshopMission(missionId)) return;
    set({ missionId, phase: "briefing", ...fresh(missionId), pending: null, selectedWireId: null, notice: null, hintIndex: -1, explanation: "", prediction: "", feedback: null, tutorStatus: "idle", tutorError: null, attemptId: null, saved: null });
    api
      .createAttempt(anonymousClientId(), missionId)
      .then((a) => get().missionId === missionId && set({ attemptId: a.attempt_id }))
      .catch(() => undefined);
  },
  begin: () => set({ phase: "experiment" }),

  clickTerminal: (t) => {
    const { pending } = get();
    if (!pending) set({ pending: t, selectedWireId: null, notice: null });
    else if (pending === t) set({ pending: null });
    else get().connect(pending, t);
  },

  connect: (a, b) => {
    const s = get();
    if (a === b) {
      set({ pending: null, notice: "A wire needs two different terminals." });
      return false;
    }
    if (s.wires.some((w) => key(w.from, w.to) === key(a, b))) {
      set({ pending: null, notice: "Those two terminals are already connected." });
      return false;
    }
    const wires = [...s.wires, { id: wid(), from: a, to: b }];
    set({ wires, pending: null, notice: null, ...evaluate(s.missionId, s.parts, wires, s.observations) });
    return true;
  },

  deleteWire: (id) => {
    const s = get();
    const wires = s.wires.filter((w) => w.id !== id);
    set({ wires, selectedWireId: null, ...evaluate(s.missionId, s.parts, wires, s.observations) });
  },
  selectWire: (id) => set({ selectedWireId: id, pending: null }),

  updatePart: (id, patch) => {
    const s = get();
    const parts = s.parts.map((p) => (p.id === id ? { ...p, ...patch } : p));
    set(evaluate(s.missionId, parts, s.wires, s.observations));
  },

  replaceFuse: () => {
    const s = get();
    const parts = s.parts.map((p) => (p.kind === "fuse" ? { ...p, blown: false } : p));
    const next = evaluate(s.missionId, parts, s.wires, s.observations);
    set({ ...next, notice: next.result.blownFuses.length ? "The new fuse blew immediately: there is still a short circuit." : null });
  },

  recordReading: () => {
    const s = get();
    const mission = getWorkshopMission(s.missionId)!;
    const a = analyse(mission, s.parts, s.result);
    if (!a.ammeterInSeries || !a.voltmeterAcross) {
      set({ notice: "Readings are only valid with the ammeter in series and the voltmeter across the resistor." });
      return;
    }
    const bat = s.parts.find((p) => p.kind === "battery")!;
    const r1 = s.parts.find((p) => p.id === "r1")!;
    const reading = { volts: bat.value ?? 0, meterV: Math.abs(s.result.parts.vm.voltage), meterI: Math.abs(s.result.parts.am.current), resistance: r1.value ?? 0 };
    const readings = [...s.observations.readings.filter((x) => !(x.volts === reading.volts && x.resistance === reading.resistance)), reading];
    const observations = { ...s.observations, readings };
    set({ observations, notice: null, verdict: checkMission(mission, s.parts, s.wires, observations) });
  },

  showHint: () => {
    const m = getWorkshopMission(get().missionId)!;
    set({ hintIndex: Math.min(get().hintIndex + 1, m.hints.length - 1) });
  },
  resetView: () => set({ resetToken: get().resetToken + 1 }),
  setExplanation: (t) => set({ explanation: t }),
  savePrediction: (t) => set({ prediction: t.trim() }),

  submitExplanation: async (text) => {
    const s = get();
    const explanation = (text ?? s.explanation).trim();
    if (!explanation) return;
    set({ explanation: text ?? s.explanation, tutorStatus: "loading", tutorError: null });
    try {
      const feedback = await api.guideFeedback({
        mission_id: s.missionId,
        student_text: explanation,
        context: { experiment_success: s.verdict.success, status: s.verdict.status },
      });
      set({ feedback, tutorStatus: "idle" });
      const st = get();
      if (st.verdict.success && feedback.understanding !== "not_yet") await st.finish();
    } catch (err) {
      set({ tutorStatus: "error", tutorError: err instanceof ApiError ? err.message : "The tutor is unavailable right now." });
    }
  },

  finish: async (anyway = false) => {
    const s = get();
    if (!s.verdict.success) return;
    if (!anyway && (!s.feedback || s.feedback.understanding === "not_yet")) return;
    let saved = false;
    if (s.attemptId) {
      try {
        const r = await api.completeAttempt(s.attemptId, {
          circuit: { wires: [], switch_on: false },
          workshop: toPayload(s),
          explanation_text: s.explanation.trim() || undefined,
          understanding_level: s.feedback?.understanding ?? null,
          identified_concept: s.feedback?.matched_ideas?.[0] ?? null,
        });
        saved = r.completed;
      } catch {
        saved = false;
      }
    }
    set({ phase: "complete", saved });
  },
}));
