import { create } from "zustand";
import { api, ApiError } from "../api/client";
import type { Mission, PublicConfig, TutorFeedback, Understanding } from "../api/types";
import { addWire, evaluateCircuit, isExperimentSuccess, removeWire } from "../features/circuit/circuitEngine";
import type { CircuitResult, TerminalId, Wire } from "../features/circuit/circuitTypes";
import type { VoiceState } from "../features/voice/voiceTypes";
import { offlineElectricity, offlineMissions } from "../features/tutor/offlineTutor";
import { useVoiceConfig } from "../features/voice/voiceConfig";

export type Phase = "landing" | "briefing" | "experiment" | "complete";
type LoadStatus = "loading" | "ready" | "error";

export interface CompletionSummary {
  missionId: string;
  saved: boolean;
  understanding: Understanding | null;
  concept: string | null;
}

interface LocalProgress {
  completed: boolean;
  understanding: Understanding | null;
}

export interface ExperimentState {
  config: PublicConfig | null;
  missions: Mission[];
  loadStatus: LoadStatus;
  /** Missions come from the bundled copy because the server could not be reached. */
  offline: boolean;
  phase: Phase;
  missionId: string | null;

  wires: Wire[];
  switchOn: boolean;
  circuit: CircuitResult;
  pendingTerminal: TerminalId | null;
  selectedWireId: string | null;
  experimentSolved: boolean;
  hintIndex: number;
  notice: string | null;
  viewResetToken: number;
  /** Chirag built this circuit as a demonstration: nothing counts until the mission is reset or the demonstration undone. */
  demo: boolean;
  /** Grows each time a mission (re)starts. */
  runToken: number;

  explanation: string;
  voiceState: VoiceState;
  tutorStatus: "idle" | "loading" | "error";
  tutorError: string | null;
  feedback: TutorFeedback | null;

  attemptId: string | null;
  completion: CompletionSummary | null;
  progress: Record<string, LocalProgress>;

  loadInitial: () => Promise<void>;
  enterLab: () => void;
  startMission: (missionId: string) => void;
  beginExperiment: () => void;
  clickTerminal: (t: TerminalId) => void;
  connect: (from: TerminalId, to: TerminalId) => boolean;
  deleteWire: (id: string) => void;
  selectWire: (id: string | null) => void;
  toggleSwitch: () => void;
  setDemo: (demo: boolean) => void;
  /** Put the bench back to an earlier state (undo). The circuit is evaluated again, never copied. */
  restoreCircuit: (wires: Wire[], switchOn: boolean, demo: boolean) => void;
  resetMission: () => void;
  showNextHint: () => void;
  resetView: () => void;
  dismissNotice: () => void;
  setExplanation: (text: string) => void;
  setVoiceState: (state: VoiceState) => void;
  submitExplanation: (latestText?: string) => Promise<void>;
  finishMission: (finishAnyway?: boolean) => Promise<void>;
}

const PROGRESS_KEY = "bks.progress.v1";
const CLIENT_KEY = "bks.client.v1";

function safeStorage<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function anonymousClientId(): string {
  return safeStorage(() => {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) {
      id = `anon-${crypto.randomUUID().replace(/-/g, "").slice(0, 20)}`;
      localStorage.setItem(CLIENT_KEY, id);
    }
    return id;
  }, "anon-ephemeral-session");
}

const loadProgress = (): Record<string, LocalProgress> =>
  safeStorage(() => JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}"), {});

const saveProgress = (p: Record<string, LocalProgress>) => safeStorage(() => localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)), undefined);

let wireCounter = 0;
const nextWireId = () => `wire-${Date.now().toString(36)}-${++wireCounter}`;

const toDTO = (wires: Wire[]) => wires.map((w) => ({ from_terminal: w.from, to_terminal: w.to }));

const NOTICE_TEXT = {
  self_connection: "A wire needs two different terminals.",
  duplicate: "Those two terminals are already connected.",
  unknown_terminal: "That is not a valid terminal.",
};

/** `demo`: a demonstrated circuit never marks the experiment as solved by the learner. */
function circuitPatch(wires: Wire[], switchOn: boolean, solved: boolean, demo = false) {
  const circuit = evaluateCircuit(wires, switchOn);
  return { wires, switchOn, circuit, experimentSolved: solved || (!demo && isExperimentSuccess(circuit)) };
}

export const useExperimentStore = create<ExperimentState>((set, get) => ({
  config: null,
  missions: [],
  loadStatus: "loading",
  offline: false,
  phase: "landing",
  missionId: null,
  wires: [],
  switchOn: false,
  circuit: evaluateCircuit([], false),
  pendingTerminal: null,
  selectedWireId: null,
  experimentSolved: false,
  hintIndex: -1,
  notice: null,
  viewResetToken: 0,
  demo: false,
  runToken: 0,
  explanation: "",
  voiceState: "typed_ready",
  tutorStatus: "idle",
  tutorError: null,
  feedback: null,
  attemptId: null,
  completion: null,
  progress: loadProgress(),

  loadInitial: async () => {
    set({ loadStatus: "loading" });
    try {
      const [config, missions] = await Promise.all([api.publicConfig(), api.missions()]);
      set({ config, missions, loadStatus: "ready", offline: false });
      useVoiceConfig.setState({ config, status: "ready" });
    } catch {
      // Server unreachable: the bundled missions keep the lab usable (progress stays on this device).
      const missions = await offlineMissions().catch(() => []);
      set(missions.length ? { missions, loadStatus: "ready", offline: true } : { loadStatus: "error" });
      return;
    }
    // Merge server progress (best effort; the lab works without it).
    try {
      const server = await api.progress(anonymousClientId());
      const merged = { ...get().progress };
      for (const m of server.missions) {
        merged[m.mission_id] = {
          completed: merged[m.mission_id]?.completed || m.completed,
          understanding: m.best_understanding ?? merged[m.mission_id]?.understanding ?? null,
        };
      }
      saveProgress(merged);
      set({ progress: merged });
    } catch {
      /* offline progress only */
    }
  },

  enterLab: () => {
    const { missions, progress } = get();
    const next = missions.find((m) => !progress[m.id]?.completed) ?? missions[0];
    if (next) get().startMission(next.id);
  },

  startMission: (missionId) => {
    const mission = get().missions.find((m) => m.id === missionId);
    if (!mission) return;
    const wires = mission.starting_circuit.wires.map((w) => ({ id: nextWireId(), from: w.from_terminal, to: w.to_terminal }));
    const patch = circuitPatch(wires, mission.starting_circuit.switch_on, false);
    set({
      ...patch,
      experimentSolved: false,
      demo: false,
      runToken: get().runToken + 1,
      phase: "briefing",
      missionId,
      pendingTerminal: null,
      selectedWireId: null,
      hintIndex: -1,
      notice: null,
      explanation: "",
      voiceState: "typed_ready",
      tutorStatus: "idle",
      tutorError: null,
      feedback: null,
      completion: null,
      attemptId: null,
    });
    api
      .createAttempt(anonymousClientId(), missionId)
      .then((a) => get().missionId === missionId && set({ attemptId: a.attempt_id }))
      .catch(() => undefined);
  },

  beginExperiment: () => set({ phase: "experiment" }),

  clickTerminal: (t) => {
    const { pendingTerminal } = get();
    if (!pendingTerminal) {
      set({ pendingTerminal: t, selectedWireId: null, notice: null });
    } else if (pendingTerminal === t) {
      set({ pendingTerminal: null });
    } else {
      get().connect(pendingTerminal, t);
    }
  },

  connect: (from, to) => {
    const { wires, switchOn, experimentSolved, demo } = get();
    const result = addWire(wires, from, to, nextWireId());
    if (!result.ok) {
      set({ pendingTerminal: null, notice: NOTICE_TEXT[result.reason] });
      return false;
    }
    set({ ...circuitPatch(result.wires, switchOn, experimentSolved, demo), pendingTerminal: null, notice: null });
    return true;
  },

  deleteWire: (id) => {
    const { wires, switchOn, experimentSolved, demo } = get();
    set({ ...circuitPatch(removeWire(wires, id), switchOn, experimentSolved, demo), selectedWireId: null });
  },

  selectWire: (id) => set({ selectedWireId: id, pendingTerminal: null }),

  toggleSwitch: () => {
    const { wires, switchOn, experimentSolved, demo } = get();
    set(circuitPatch(wires, !switchOn, experimentSolved, demo));
  },

  setDemo: (demo) => set({ demo }),
  restoreCircuit: (wires, switchOn, demo) =>
    set({
      ...circuitPatch(wires, switchOn, get().experimentSolved, demo),
      demo,
      pendingTerminal: null,
      selectedWireId: null,
      notice: null,
      // an explanation given during a demonstration does not carry over to the learner's own circuit
      ...(get().demo && !demo ? { feedback: null, tutorStatus: "idle" as const, tutorError: null } : {}),
    }),

  resetMission: () => {
    const { missionId } = get();
    if (missionId) {
      get().startMission(missionId);
      set({ phase: "experiment" });
    }
  },

  showNextHint: () => {
    const mission = get().missions.find((m) => m.id === get().missionId);
    if (mission) set({ hintIndex: Math.min(get().hintIndex + 1, mission.hints.length - 1) });
  },

  resetView: () => set({ viewResetToken: get().viewResetToken + 1 }),
  dismissNotice: () => set({ notice: null }),
  setExplanation: (text) => set({ explanation: text }),
  setVoiceState: (voiceState) => set({ voiceState }),

  submitExplanation: async (latestText) => {
    const state = get();
    // Text inserted by an external dictation tool is read straight from the field if provided.
    const explanation = (latestText ?? state.explanation).trim();
    if (!state.missionId || !explanation) return;
    set({ explanation: latestText ?? state.explanation, tutorStatus: "loading", tutorError: null });
    const c = state.circuit;
    try {
      const body = {
        mission_id: state.missionId,
        // an explanation of Chirag's demonstration is answered, but not recorded as the learner's attempt
        attempt_id: state.demo ? null : state.attemptId,
        experiment: {
          is_complete: c.isComplete,
          switch_on: state.switchOn,
          bulb_on: c.bulbOn,
          short_circuit: c.shortCircuit,
          missing_connections: c.missingConnections,
        },
        student_explanation: explanation,
      };
      const feedback = await api.tutorFeedback(body).catch((e) => {
        if (get().offline && e instanceof ApiError && (e.status === 0 || e.status >= 500)) return offlineElectricity(body);
        throw e;
      });
      if (state.demo !== get().demo || state.runToken !== get().runToken) return set({ tutorStatus: "idle" }); // it was about a circuit that has gone
      set({ feedback, tutorStatus: "idle" });
      if (canComplete(get(), feedback)) await get().finishMission();
    } catch (err) {
      if (state.demo !== get().demo || state.runToken !== get().runToken) return set({ tutorStatus: "idle" });
      // Keep the explanation and experiment untouched on failure.
      set({ tutorStatus: "error", tutorError: err instanceof ApiError ? err.message : "The tutor is unavailable right now." });
    }
  },

  finishMission: async (finishAnyway = false) => {
    const state = get();
    const mission = state.missions.find((m) => m.id === state.missionId);
    if (!mission || !canComplete(state, state.feedback, finishAnyway)) return;
    let saved = false;
    if (state.attemptId) {
      try {
        const r = await api.completeAttempt(state.attemptId, {
          circuit: { wires: toDTO(state.wires), switch_on: state.switchOn },
          explanation_text: state.explanation.trim() || undefined,
          understanding_level: state.feedback?.understanding ?? null,
          identified_concept: state.feedback?.identified_concept ?? null,
        });
        saved = r.completed;
      } catch {
        saved = false;
      }
    }
    const progress = {
      ...state.progress,
      [mission.id]: { completed: true, understanding: state.feedback?.understanding ?? state.progress[mission.id]?.understanding ?? null },
    };
    saveProgress(progress);
    set({
      phase: "complete",
      progress,
      completion: {
        missionId: mission.id,
        saved,
        understanding: state.feedback?.understanding ?? null,
        concept: state.feedback?.identified_concept ?? null,
      },
    });
  },
}));

/**
 * Completion is decided by the deterministic circuit, never by a button alone:
 *  - build/repair missions: circuit success (bulb on AND switch in series) + an explanation the tutor
 *    rated at least "developing". With `finishAnyway` (explicit student choice after feedback, or when
 *    the tutor is unavailable) any reviewed explanation is enough, so AI never blocks progress;
 *  - explain mission: working circuit + tutor judged the explanation "understood".
 */
export function canComplete(
  state: Pick<ExperimentState, "missions" | "missionId" | "circuit" | "tutorStatus"> & { demo?: boolean },
  feedback: TutorFeedback | null,
  finishAnyway = false,
): boolean {
  const mission = state.missions.find((m) => m.id === state.missionId);
  if (!mission || state.demo) return false;
  if (mission.success_condition === "explanation_understood") {
    return state.circuit.bulbOn && feedback?.understanding === "understood";
  }
  if (!isExperimentSuccess(state.circuit)) return false;
  if (finishAnyway) return feedback !== null || state.tutorStatus === "error";
  return feedback !== null && feedback.understanding !== "not_yet";
}
