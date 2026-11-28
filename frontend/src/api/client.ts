import type { AttemptOut, AttemptResult, Mission, ProgressOut, PublicConfig, TutorFeedback, TutorRequest, VoiceSession, WireDTO } from "./types";

/** Error carrying the backend's structured error code (never a stack trace). */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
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
  publicConfig: () => request<PublicConfig>("/config/public"),
  missions: () => request<Mission[]>("/missions"),
  tutorFeedback: (body: TutorRequest) => post<TutorFeedback>("/tutor/feedback", body),
  createAttempt: (anonymous_client_id: string, mission_id: string) => post<AttemptOut>("/attempts", { anonymous_client_id, mission_id }),
  completeAttempt: (
    attemptId: string,
    body: { circuit: { wires: WireDTO[]; switch_on: boolean }; explanation_text?: string; understanding_level?: string | null; identified_concept?: string | null },
  ) => post<AttemptResult>(`/attempts/${encodeURIComponent(attemptId)}/complete`, body),
  progress: (clientId: string) => request<ProgressOut>(`/progress/${encodeURIComponent(clientId)}`),
  voiceSession: () => post<VoiceSession>("/voice/session"),
};
