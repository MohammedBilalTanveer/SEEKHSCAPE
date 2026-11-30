/** The three quiz calls. Every failure becomes an ApiError with a line the learner can read. */
import { ApiError, apiUrl } from "../../api/client";
import type { QuizAnswer, QuizHint, QuizMode, QuizStart } from "./types";

async function post<T>(path: string, body: unknown, signal: AbortSignal, timeoutMs: number): Promise<T> {
  const timeout = new AbortController();
  const stop = () => timeout.abort();
  signal.addEventListener("abort", stop);
  const timer = setTimeout(stop, timeoutMs);
  try {
    const res = await fetch(apiUrl(`quiz/${path}`), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: timeout.signal });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(res.status, data?.error?.code ?? "HTTP_ERROR", data?.error?.message ?? `Request failed (${res.status})`);
    if (!data) throw new ApiError(res.status, "BAD_RESPONSE", "The quiz server sent an unreadable answer.");
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, "NETWORK_ERROR", "I can't reach the quiz server right now.");
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", stop);
  }
}

export const quizApi = {
  // The first call may have to wake a sleeping server.
  start: (body: { anonymous_client_id: string; topic_id: string; mode: QuizMode; language: string }, signal: AbortSignal) => post<QuizStart>("start", body, signal, 75000),
  answer: (quizId: string, body: { anonymous_client_id: string; question_id: string; option_id: string }, signal: AbortSignal) =>
    post<QuizAnswer>(`${encodeURIComponent(quizId)}/answer`, body, signal, 20000),
  hint: (quizId: string, body: { anonymous_client_id: string; question_id: string }, signal: AbortSignal) =>
    post<QuizHint>(`${encodeURIComponent(quizId)}/hint`, body, signal, 20000),
};
