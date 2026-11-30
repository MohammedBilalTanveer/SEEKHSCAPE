import type { TerminalId } from "../features/circuit/circuitTypes";

export type Understanding = "not_yet" | "developing" | "understood";

export interface PublicConfig {
  app_name: string;
  voice: {
    desktop_instructions_enabled: boolean;
    desktop_shortcut_label: string;
    desktop_app_detected: null;
    direct_api_available: boolean;
    /** Chirag's natural voice is available on the server. Absent on older servers. */
    natural_voice?: boolean;
    typed_input_available: boolean;
    default_mode: string;
  };
  tutor: { provider: "rules" | "gemini"; available: boolean };
  /** Absent on older servers. openai: configured | not_configured | missing_model | disabled */
  conversation?: { available: boolean; openai: string; rules_fallback: boolean; languages: Record<string, string> };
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
  /** Lets the server remember its own rating for this attempt. */
  attempt_id?: string | null;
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

/** Shared rubric-based tutor used by the Circuit Workshop, History and Geography modules. */
export interface GuideRequest {
  mission_id: string;
  student_text: string;
  language?: string;
  /** The object being inspected: the server then uses that object's question and rubric. */
  object_id?: string | null;
  /** Deterministic scene/simulation state (never decided by AI). */
  context?: Record<string, unknown>;
}

export interface SourceRef {
  id: string;
  title: string;
  publisher: string;
  url: string;
}

export interface GuideFeedback {
  message: string;
  understanding: Understanding;
  matched_ideas: string[];
  missing_ideas: string[];
  misconception: string | null;
  follow_up: string | null;
  provider: string;
  sources: SourceRef[];
}

export interface LessonFact {
  id: string;
  text: string;
  status: "evidence" | "interpretation" | "debated" | "reconstruction" | "approximate" | "unknown";
  confidence?: "high" | "medium" | "low" | null;
  reconstruction_notes?: string | null;
  sources: string[];
}

export interface Lesson {
  id: string;
  subject: string;
  topic: string;
  title: string;
  grades: string;
  briefing: string;
  facts: LessonFact[];
  missions: { id: string; title: string; prompt: string; objective: string; required_visits: string[]; allowed_visits?: string[] }[];
  site?: string | null;
  /** What Chirag asks about each inspectable object (questions only). */
  object_prompts?: { object_id: string; question: string }[];
  sources: (SourceRef & { accessed: string; verification: string })[];
}

// ------------------------------------------------------------------ conversation (/api/conversation/message)
export type ReplyLanguage = "en" | "hi" | "hinglish" | "kn" | "ta" | "te";
export interface ConversationAction {
  type: "OPEN_TOPIC" | "NAVIGATE_TO_WAYPOINT" | "TOUR_CONTROL" | "SPEECH_CONTROL" | "SET_LANGUAGE" | "CONTROL_EXPERIMENT" | "SHOW_HINT" | "EXPLAIN_FOCUS" | "SUBMIT_MISSION_ANSWER" | "START_QUIZ" | "QUIZ_ANSWER" | "QUIZ_CONTROL" | "CLOSE_PANEL";
  topic_id?: string | null;
  route?: string | null;
  world_id?: string | null;
  tour_id?: string | null;
  start_tour?: boolean;
  waypoint_id?: string | null;
  mode?: "guide" | "teleport" | null;
  control?: string | null;
  control_id?: string | null;
  value?: string | null;
  /** Named arguments of a control, e.g. { from: "battery.pos", to: "switch.a" }. */
  params?: Record<string, string>;
  /** The argument Chirag has just asked for: the action is incomplete and must not run. */
  missing?: string | null;
  language?: ReplyLanguage | null;
}
/** The quiz question on screen (no answer key: the browser never has it). */
export interface QuizContext {
  topic_id: string;
  question_id: string;
  question: string;
  options: { id: string; text: string }[];
  answered: boolean;
}
export interface ConversationRequest {
  session_id: string;
  text: string;
  input_method: "typed" | "wispr_desktop" | "browser_speech" | "wispr_api";
  preferred_language: ReplyLanguage;
  route: string;
  subject?: string | null;
  world_id?: string | null;
  mission_id?: string | null;
  objective?: string | null;
  inspected_object_id?: string | null;
  available_waypoints?: string[] | null;
  available_controls?: string[] | null;
  tour_active: boolean;
  /** One id per turn: duplicates and stale answers are dropped. */
  utterance_id?: string | null;
  confidence?: number | null;
  /** Short text values describing the open experiment. */
  experiment?: Record<string, string>;
  quiz?: QuizContext | null;
  pending_action?: ConversationAction | null;
  history: { role: "student" | "chirag"; text: string }[];
}
export interface ConversationResponse {
  message: string;
  language: ReplyLanguage;
  input_language: string;
  intent: string;
  confidence: number;
  provider: "rules" | "lesson" | "openai";
  provider_status: string;
  actions: ConversationAction[];
  requires_confirmation: boolean;
  pending_action: ConversationAction | null;
  options: { topic_id: string; title: string }[];
  sources: { id: string; title: string; publisher: string; url: string }[];
  grounded: boolean;
  note: string | null;
  utterance_id?: string | null;
  clarification?: string | null;
}
