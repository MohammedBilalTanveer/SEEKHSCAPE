/** FROZEN CONTRACT: the quiz API. The answer key exists only on the server. */
export type QuizMode = "QUICK_CHECK" | "MISSION_CHECK";

export interface QuizQuestion {
  id: string;
  text: string;
  options: { id: string; text: string }[];
  hint_available: boolean;
  /** Object or waypoint in the current world that the question is about, if any. */
  object_id: string | null;
}

/** POST /api/quiz/start { anonymous_client_id, topic_id, mode, language } */
export interface QuizStart {
  quiz_id: string;
  topic_id: string;
  title: string;
  mode: QuizMode;
  total: number;
  question: QuizQuestion;
}

/** POST /api/quiz/{quiz_id}/answer { anonymous_client_id, question_id, option_id } */
export interface QuizAnswer {
  correct: boolean;
  correct_option_id: string;
  explanation: string;
  fact_ids: string[];
  sources: { id: string; title: string; publisher: string; url: string }[];
  next: QuizQuestion | null;
  finished: boolean;
  score: number;
  answered: number;
  total: number;
  /** When finished: what to revise (question texts answered wrongly) and one encouraging line. */
  revise: string[];
  summary: string | null;
}

/** POST /api/quiz/{quiz_id}/hint { anonymous_client_id, question_id } -> { hint } */
export interface QuizHint {
  hint: string;
}
