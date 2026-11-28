import type { Mission, PublicConfig, TutorFeedback } from "../api/types";

const base = {
  intro_text: "intro",
  requires_explanation: true,
  hints: ["h1", "h2"],
  concepts: ["closed_circuit"],
  misconceptions: [],
  completion_message: "done",
};

export const MISSIONS: Mission[] = [
  { ...base, id: "electricity_01", order: 1, title: "Light It Up", objective: "o1", starting_circuit: { wires: [], switch_on: false }, success_condition: "bulb_on_with_switch" },
  {
    ...base,
    id: "electricity_03",
    order: 3,
    title: "Explain the Circuit",
    objective: "o3",
    success_condition: "explanation_understood",
    starting_circuit: {
      wires: [
        { from_terminal: "battery.pos", to_terminal: "switch.a" },
        { from_terminal: "switch.b", to_terminal: "bulb.a" },
        { from_terminal: "bulb.b", to_terminal: "battery.neg" },
      ],
      switch_on: true,
    },
  },
];

export const CONFIG: PublicConfig = {
  app_name: "BolKeSeekho",
  voice: {
    desktop_instructions_enabled: true,
    desktop_shortcut_label: "Caps Lock",
    desktop_app_detected: null,
    direct_api_available: false,
    typed_input_available: true,
    default_mode: "typed_or_desktop",
  },
  tutor: { provider: "rules", available: true },
  lab: { subject: "electricity", available: true },
};

export const feedback = (understanding: TutorFeedback["understanding"]): TutorFeedback => ({
  message: "msg",
  understanding,
  identified_concept: "closed_circuit",
  misconception: null,
  next_hint: null,
  encourage_retry: understanding !== "understood",
  provider: "rules",
  fallback_used: false,
});
