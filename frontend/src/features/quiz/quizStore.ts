/**
 * The one running quiz. The server marks every answer: this store never knows which option is right before the reply.
 * Clicks, keys and voice all call the same functions. A reply that arrives after close() or a new start is ignored.
 */
import { preferredFor } from "../voice/languages";
import { create } from "zustand";
import { ApiError } from "../../api/client";
import { anonymousClientId } from "../../store/experimentStore";
import type { QuizHandlers } from "../conversation/worldActions";
import { topicById } from "../conversation/catalog";
import { stopSpeaking } from "../voice/speech";
import { chiragSays, useVoice } from "../voice/voiceSession";
import { quizApi } from "./quizApi";
import type { QuizAnswer, QuizMode, QuizQuestion } from "./types";

export type QuizPhase = "closed" | "loading" | "question" | "result" | "finished" | "failed";

export interface QuizProblem {
  message: string;
  /** What "Try again" repeats. "restart" = this quiz is gone, start a new one. null = nothing to retry. */
  retry: "start" | "answer" | "hint" | "restart" | null;
}

interface QuizState {
  phase: QuizPhase;
  topicId: string;
  title: string;
  mode: QuizMode;
  quizId: string;
  question: QuizQuestion | null;
  number: number;
  total: number;
  /** The option sent for this question. While it is set and unanswered, no other option can be sent. */
  picked: string | null;
  result: QuizAnswer | null;
  hint: string | null;
  busy: "answer" | "hint" | null;
  problem: QuizProblem | null;
  score: number;
  answered: number;
  revise: string[];
  summary: string;
  /** Raised when the learner used the panel or a button: the panel then moves focus to its heading. Voice never moves focus. */
  focusToken: number;
  start: (topicId: string, mode?: QuizMode, byHand?: boolean) => void;
  answer: (optionId: string) => void;
  next: () => void;
  repeat: () => void;
  askHint: () => void;
  explain: () => void;
  finish: () => void;
  again: (byHand?: boolean) => void;
  retry: () => void;
  close: () => void;
}

const LETTERS = "ABCDEF";
export const letter = (i: number) => LETTERS[i] ?? String(i + 1);

const say = (text: string) => chiragSays(text, "en"); // the reviewed content is English
const sentence = (t: string) => (/[.?!]$/.test(t) ? t : `${t}.`);

export const readAloud = (q: QuizQuestion, number: number, total: number) =>
  `Question ${number} of ${total}. ${sentence(q.text)} ${q.options.map((o, i) => `${letter(i)}: ${sentence(o.text)}`).join(" ")}`;

const FRESH = { quizId: "", question: null, number: 0, total: 0, picked: null, result: null, hint: null, busy: null, problem: null, score: 0, answered: 0, revise: [] as string[], summary: "" };

/** One generation per quiz: closing or restarting aborts its requests, and late replies are dropped. */
let run = new AbortController();
const newRun = () => {
  run.abort();
  return (run = new AbortController());
};

const GONE = new Set(["QUIZ_NOT_FOUND", "QUESTION_NOT_FOUND"]);
function problemOf(e: unknown, retry: "start" | "answer" | "hint"): QuizProblem {
  if (!(e instanceof ApiError) || e.status === 0 || e.status >= 500) return { message: "I can't reach the quiz server right now. Please try again in a moment.", retry };
  if (e.code === "RATE_LIMITED") return { message: "That was a lot of requests. Please wait a moment and try again.", retry };
  if (GONE.has(e.code)) return { message: "This quiz is not available any more. Please start it again.", retry: "restart" };
  if (e.code === "QUIZ_NOT_AVAILABLE") return { message: "There are no reviewed quiz questions for this topic yet.", retry: null };
  return { message: e.message, retry: retry === "start" ? null : retry };
}

export const useQuiz = create<QuizState>((set, get) => {
  const ask = (q: QuizQuestion, number: number, total: number) => {
    set({ phase: "question", question: q, number, total, picked: null, result: null, hint: null, busy: null, problem: null });
    say(readAloud(q, number, total));
  };

  const send = (optionId: string) => {
    const { quizId, question } = get();
    if (!question) return;
    const mine = run;
    set({ busy: "answer", picked: optionId, problem: null });
    quizApi.answer(quizId, { anonymous_client_id: anonymousClientId(), question_id: question.id, option_id: optionId }, mine.signal).then(
      (r) => {
        if (mine.signal.aborted) return;
        set({ phase: "result", result: r, busy: null, score: r.score, answered: r.answered, total: r.total, revise: r.correct ? get().revise : [...get().revise, question.text] });
        const right = question.options.findIndex((o) => o.id === r.correct_option_id);
        say(r.correct ? `Correct. ${r.explanation}` : `Not this time. The answer is ${letter(right)}: ${sentence(question.options[right]?.text ?? "")} ${r.explanation}`);
      },
      (e) => {
        if (mine.signal.aborted) return;
        const problem = problemOf(e, "answer");
        // The server may have counted this answer, so only the same one can be sent again (it returns the first result).
        // A refused option was certainly not counted: the learner may choose again.
        const refused = e instanceof ApiError && e.status === 422;
        set({ busy: null, picked: refused ? null : optionId, problem: refused ? { ...problem, retry: null } : problem });
        say(problem.message);
      },
    );
  };

  return {
    phase: "closed",
    topicId: "",
    title: "",
    mode: "QUICK_CHECK",
    focusToken: 0,
    ...FRESH,

    start: (topicId, mode = "QUICK_CHECK", byHand = false) => {
      const mine = newRun();
      set({ ...FRESH, phase: "loading", topicId, mode, title: topicById(topicId)?.title ?? "", focusToken: get().focusToken + (byHand ? 1 : 0) });
      quizApi.start({ anonymous_client_id: anonymousClientId(), topic_id: topicId, mode, language: preferredFor(useVoice.getState().language, "") }, mine.signal).then(
        (r) => {
          if (mine.signal.aborted) return;
          set({ quizId: r.quiz_id, title: r.title, mode: r.mode });
          ask(r.question, 1, r.total);
        },
        (e) => {
          if (mine.signal.aborted) return;
          const problem = problemOf(e, "start");
          set({ phase: "failed", problem });
          say(problem.message);
        },
      );
    },

    answer: (optionId) => {
      const { phase, busy, picked, question } = get();
      if (phase === "result") return say("You have already answered this question. Say next to continue.");
      if (phase !== "question" || busy === "answer" || !question?.options.some((o) => o.id === optionId)) return;
      if (picked && picked !== optionId) return say("Your first answer has not reached the server yet. Please try that one again.");
      send(optionId);
    },

    next: () => {
      const { phase, result, number, total, busy } = get();
      if (phase === "question") {
        if (busy !== "answer") say("Choose an answer first, or say finish.");
      } else if (phase === "result" && result) {
        if (result.next) ask(result.next, number + 1, total);
        else get().finish();
      }
    },

    repeat: () => {
      const { phase, question, number, total, result, summary } = get();
      if (phase === "question" && question) say(readAloud(question, number, total));
      else if (phase === "result" && result) say(`${result.correct ? "Correct." : "Not this time."} ${result.explanation}`);
      else if (phase === "finished") say(summary);
    },

    askHint: () => {
      const { phase, question, quizId, hint, busy } = get();
      if (phase === "result") return say("You have already answered this question. Say next to continue.");
      if (phase !== "question" || !question || busy) return;
      if (hint) return say(`Hint: ${hint}`);
      if (!question.hint_available) return say("There is no hint for this question.");
      const mine = run;
      const old = get().problem;
      set({ busy: "hint", problem: old?.retry === "answer" ? old : null });
      quizApi.hint(quizId, { anonymous_client_id: anonymousClientId(), question_id: question.id }, mine.signal).then(
        (r) => {
          // a hint for a question that was left or answered meanwhile is not shown
          if (mine.signal.aborted || get().question?.id !== question.id || get().phase !== "question") return;
          set({ hint: r.hint, ...(get().busy === "hint" ? { busy: null } : {}) });
          if (get().busy !== "answer") say(`Hint: ${r.hint}`);
        },
        (e) => {
          if (mine.signal.aborted || get().question?.id !== question.id || get().busy !== "hint") return;
          const problem = problemOf(e, "hint");
          set({ busy: null, problem: get().picked ? get().problem : problem });
          say(problem.message);
        },
      );
    },

    explain: () => {
      const { phase, result } = get();
      if (phase === "result" && result) say(result.explanation);
      else if (phase === "question") say("I can explain it after you answer. You can ask for a hint now.");
      else if (phase === "finished") say(get().summary);
    },

    finish: () => {
      const { phase, result, answered, score, total } = get();
      if (phase !== "question" && phase !== "result") return;
      const done = Boolean(result?.finished);
      newRun();
      const summary = result?.finished && result.summary ? result.summary : `You stopped after ${answered} of ${total} questions and answered ${score} correctly. You can practise again at any time.`;
      set({ phase: "finished", summary, busy: null, problem: null, ...(done && result ? { revise: result.revise } : {}) });
      say(`${summary} Would you like to practise again, or go back to exploring?`);
    },

    again: (byHand = false) => {
      const { topicId, mode } = get();
      if (topicId) get().start(topicId, mode, byHand);
    },

    retry: () => {
      const { problem, picked, phase } = get();
      if (problem?.retry === "start" || problem?.retry === "restart") return get().again(true);
      if (problem?.retry === "answer" && picked && phase === "question") return send(picked);
      if (problem?.retry === "hint") get().askHint();
    },

    close: () => {
      newRun();
      if (get().phase === "closed") return;
      stopSpeaking();
      set({ ...FRESH, phase: "closed" });
    },
  };
});

const isOpen = () => useQuiz.getState().phase !== "closed";

/** What the conversation may do with the quiz (registered by QuizHost while it is mounted). */
export const quizHandlers: QuizHandlers = {
  close: () => {
    if (!isOpen()) return false;
    useQuiz.getState().close();
    return true;
  },
  context: () => {
    const s = useQuiz.getState();
    if ((s.phase !== "question" && s.phase !== "result") || !s.question) return null;
    return { topic_id: s.topicId, question_id: s.question.id, question: s.question.text, options: s.question.options, answered: s.phase === "result" };
  },
  start: (topicId) => useQuiz.getState().start(topicId),
  answer: (optionId) => {
    if (!quizHandlers.context()) return say("There is no quiz question to answer right now.");
    useQuiz.getState().answer(optionId);
  },
  control: (c) => {
    const s = useQuiz.getState();
    // "again" also works after closing: it repeats the last topic.
    if (!isOpen() && !(c === "again" && s.topicId)) return say("No quiz is open. Ask me to start one.");
    if (c === "next") s.next();
    else if (c === "repeat") s.repeat();
    else if (c === "hint") s.askHint();
    else if (c === "explain") s.explain();
    else if (c === "finish") {
      if (s.phase === "question" || s.phase === "result") s.finish();
      else {
        s.close();
        say("Back to exploring.");
      }
    }
    else s.again();
  },
};
