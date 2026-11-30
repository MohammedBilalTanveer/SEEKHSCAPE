import type { AttemptOut, AttemptResult, GuideFeedback, GuideRequest, Lesson, Mission, ProgressOut, PublicConfig, TutorFeedback, TutorRequest, VoiceSession, WireDTO, ConversationRequest, ConversationResponse } from "./types";

/** Error carrying the backend's structured error code (never a stack trace). */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/**
 * The ONLY place that decides where API calls go.
 *  - VITE_API_BASE_URL empty/unset (local Docker, Vite dev): relative "/api/..." (Nginx or Vite proxy).
 *  - VITE_API_BASE_URL="https://<service>.onrender.com" (Vercel): absolute "https://<service>.onrender.com/api/...".
 * It is a PUBLIC origin, never a secret. Trailing slashes and an accidental trailing "/api" are normalised.
 */
export function normaliseApiBase(raw: string | undefined): string {
  return (raw ?? "").trim().replace(/\/+$/, "").replace(/\/api$/i, "");
}

export const API_BASE = normaliseApiBase(import.meta.env.VITE_API_BASE_URL);

export function apiUrl(path: string, base: string = API_BASE): string {
  return `${base}/api/${path.replace(/^\/+/, "")}`;
}

/** Remote (e.g. free-tier Render) servers may need time to wake up from sleep. */
export const IS_REMOTE_API = API_BASE !== "";

async function request<T>(path: string, init?: RequestInit, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  init?.signal?.addEventListener("abort", () => controller.abort());
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(apiUrl(path), {
      ...init,
      signal: controller.signal,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Could not reach the lab server.");
  } finally {
    clearTimeout(timer);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = body?.error ?? {};
    throw new ApiError(res.status, err.code ?? "HTTP_ERROR", err.message ?? `Request failed (${res.status})`);
  }
  return body as T;
}

const post = <T>(path: string, data?: unknown) => request<T>(path, { method: "POST", body: JSON.stringify(data ?? {}) });

export const api = {
  // First calls get a long timeout so a sleeping remote backend has time to cold-start.
  publicConfig: () => request<PublicConfig>("/config/public", undefined, 75000),
  missions: () => request<Mission[]>("/missions", undefined, 75000),
  tutorFeedback: (body: TutorRequest) => post<TutorFeedback>("/tutor/feedback", body),
  createAttempt: (anonymous_client_id: string, mission_id: string) => post<AttemptOut>("/attempts", { anonymous_client_id, mission_id }),
  completeAttempt: (
    attemptId: string,
    body: {
      circuit: { wires: WireDTO[]; switch_on: boolean };
      workshop?: unknown;
      guide?: { visited: string[] };
      explanation_text?: string;
      understanding_level?: string | null;
      identified_concept?: string | null;
    },
  ) => post<AttemptResult>(`/attempts/${encodeURIComponent(attemptId)}/complete`, body),
  progress: (clientId: string) => request<ProgressOut>(`/progress/${encodeURIComponent(clientId)}`),
  voiceSession: () => post<VoiceSession>("/voice/session"),
  guideFeedback: (body: GuideRequest) => post<GuideFeedback>("/guide/feedback", body),
  attemptEvent: (attemptId: string, target: string) => post<{ recorded: boolean; visited: string[] }>(`/attempts/${encodeURIComponent(attemptId)}/events`, { kind: "visit", target }),
  lesson: (lessonId: string) => request<Lesson>(`/content/${encodeURIComponent(lessonId)}`, undefined, 75000),
  // One endpoint for every input method (typed, Wispr desktop, browser speech, Wispr API). Long enough for an optional AI answer.
  conversation: (body: ConversationRequest, signal?: AbortSignal) => request<ConversationResponse>("/conversation/message", { method: "POST", body: JSON.stringify(body), signal }, 22000),
};
