import type { TerminalId } from "../features/circuit/circuitTypes";

export type Understanding = "not_yet" | "developing" | "understood";

export interface PublicConfig {
  app_name: string;
  voice: {
    desktop_instructions_enabled: boolean;
    desktop_shortcut_label: string;
    desktop_app_detected: null;
    direct_api_available: boolean;
    typed_input_available: boolean;
    default_mode: string;
  };
  tutor: { provider: "rules" | "gemini"; available: boolean };
  lab: { subject: string; available: boolean };
}

export interface WireDTO {
  from_terminal: TerminalId;
  to_terminal: TerminalId;
}

export interface Mission {
  id: string;
  order: number;
  title: string;
  objective: string;
  intro_text: string;
  starting_circuit: { wires: WireDTO[]; switch_on: boolean };
  success_condition: "bulb_on_with_switch" | "explanation_understood";
  requires_explanation: boolean;
  hints: string[];
  concepts: string[];
  misconceptions: { id: string; description: string }[];
  completion_message: string;
}

export interface TutorRequest {
  mission_id: string;
  experiment: {
    is_complete: boolean;
    switch_on: boolean;
    bulb_on: boolean;
    short_circuit: boolean;
    missing_connections: string[];
  };
  student_explanation: string;
}

export interface TutorFeedback {
  message: string;
  understanding: Understanding;
  identified_concept: string | null;
  misconception: string | null;
  next_hint: string | null;
  encourage_retry: boolean;
  provider: string;
  fallback_used: boolean;
}

export interface AttemptOut {
  attempt_id: string;
  mission_id: string;
  started_at: string;
}

export interface AttemptResult {
  attempt_id: string;
  mission_id: string;
  experiment_success: boolean;
  completed: boolean;
  reason: string;
}

export interface ProgressOut {
  anonymous_client_id: string;
  missions: { mission_id: string; attempts: number; completed: boolean; best_understanding: Understanding | null }[];
}

export interface VoiceSession {
  provider: "wispr_api";
  access_token: string;
  expires_in: number;
  websocket_url: string;
  languages: string[];
  max_session_seconds: number;
}
