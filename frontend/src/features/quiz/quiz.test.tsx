/** The quiz in the browser, with the real store, panel and API client and a stubbed network. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuizButton } from "../../components/quiz/QuizButton";
import QuizHost from "../../components/quiz/QuizHost";
import { registry } from "../conversation/worldActions";
import { useExploration } from "../exploration/explorationStore";
import { useTour } from "../tours/tourStore";
import { useVoice } from "../voice/voiceSession";
import { useQuiz } from "./quizStore";
import type { QuizAnswer, QuizQuestion } from "./types";

const TOPIC = "history.india.sanchi";
const question = (n: number, extra: Partial<QuizQuestion> = {}): QuizQuestion => ({
  id: `q${n}`,
  text: `Sample question ${n}?`,
  options: ["first", "second", "third", "fourth"].map((t, i) => ({ id: "abcd"[i], text: `${t} choice ${n}` })),
  hint_available: true,
  object_id: null,
  ...extra,
});
const SOURCE = { id: "s", title: "Sample source", publisher: "Sample press", url: "https://example.org/s" };
const START = { quiz_id: "f".repeat(32), topic_id: TOPIC, title: "Sanchi stupa", mode: "QUICK_CHECK", total: 3, question: question(1) };
const marked = (n: number, correct: boolean, extra: Partial<QuizAnswer> = {}): QuizAnswer => ({
  correct, correct_option_id: "b", explanation: `Because of fact ${n}.`, fact_ids: ["f"], sources: [SOURCE],
  next: n < 3 ? question(n + 1) : null, finished: n === 3, score: correct ? n : n - 1, answered: n, total: 3, revise: [], summary: n === 3 ? "You answered all 3 questions correctly. Well done!" : null, ...extra,
});

type Reply = { status?: number; body: unknown } | "offline" | Promise<{ body: unknown }>;
let replies: Reply[] = [];
const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  void url;
  const r = await (replies.shift() ?? "offline");
  if (r === "offline") throw new TypeError("Failed to fetch");
  if (init?.signal?.aborted) throw new DOMException("aborted", "AbortError");
  const status = "status" in r ? r.status ?? 200 : 200;
  return { ok: status < 400, status, json: async () => r.body } as Response;
});
const error = (status: number, code: string, message = "Refused") => ({ status, body: { error: { code, message } } });
const later = () => {
  let send!: (body: unknown) => void;
  return { reply: new Promise<{ body: unknown }>((ok) => (send = (body) => ok({ body }))), send: (b: unknown) => send(b) };
};
const call = (i: number) => ({ url: fetchMock.mock.calls[i][0], body: JSON.parse(String(fetchMock.mock.calls[i][1]?.body)) as Record<string, string> });
const said = () => useVoice.getState().turns.map((t) => t.text).join("\n");
const q = () => registry.quiz!;
const option = (text: string) => screen.getByRole("button", { name: new RegExp(text) });
const open = async (...then: Reply[]) => {
  replies = [{ body: START }, ...then];
  render(<><button>outside</button><QuizButton topicId={TOPIC} /><QuizHost /></>);
  await userEvent.click(screen.getByRole("button", { name: /Quiz me/ }));
  await screen.findByRole("heading", { name: "Sample question 1?" });
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockClear();
  replies = [];
  useVoice.setState({ session: null, turns: [], language: "en", phase: "idle" });
  useExploration.setState({ waypoints: [] });
  useTour.getState().reset();
});
afterEach(() => {
  act(() => useQuiz.getState().close());
  useQuiz.setState({ topicId: "" });
  vi.unstubAllGlobals();
});

describe("quiz by click", () => {
  it("runs from start to score, reading questions and results aloud", async () => {
    await open({ body: marked(1, true) }, { body: marked(2, false, { score: 1 }) }, { body: marked(3, true, { score: 2, revise: ["Sample question 2?"], summary: "You answered 2 of 3 correctly." }) });
    expect(call(0)).toEqual({ url: "/api/quiz/start", body: { anonymous_client_id: expect.any(String), topic_id: TOPIC, mode: "QUICK_CHECK", language: "en" } });
    expect(said()).toContain("Question 1 of 3. Sample question 1? A: first choice 1. B: second choice 1.");

    await userEvent.click(option("second choice 1"));
    expect(call(1)).toEqual({ url: `/api/quiz/${START.quiz_id}/answer`, body: { anonymous_client_id: call(0).body.anonymous_client_id, question_id: "q1", option_id: "b" } });
    expect(await screen.findByText("Your answer, correct")).toBeInTheDocument(); // words, not only a colour
    expect(screen.getByRole("link", { name: /Sample source, Sample press/ })).toHaveAttribute("href", SOURCE.url);
    expect(said()).toContain("Correct. Because of fact 1.");

    await userEvent.click(screen.getByRole("button", { name: "Next question" }));
    await userEvent.click(option("first choice 2"));
    expect(await screen.findByText("Your answer")).toBeInTheDocument();
    expect(screen.getByText("Correct answer")).toBeInTheDocument();
    expect(said()).toContain("Not this time. The answer is B: second choice 2. Because of fact 2.");
    expect(screen.getByRole("status")).toHaveTextContent("Not this time. The answer is B. Because of fact 2.");

    await userEvent.click(screen.getByRole("button", { name: "Next question" }));
    await userEvent.click(option("second choice 3"));
    await userEvent.click(await screen.findByRole("button", { name: "See my score" }));
    expect(screen.getByRole("heading", { name: "Your score: 2 of 3" })).toHaveFocus();
    expect(screen.getByRole("listitem")).toHaveTextContent("Sample question 2?");
    expect(said()).toContain("You answered 2 of 3 correctly.");
    expect(fetchMock).toHaveBeenCalledTimes(4); // nothing else is sent: no mission is completed
  });

  it("practises again with a new quiz, or goes back to exploring and returns focus", async () => {
    await open({ body: { ...START, quiz_id: "e".repeat(32), question: question(7) } });
    await userEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByTestId("quiz-panel")).toHaveTextContent("You stopped after 0 of 3 questions");
    await userEvent.click(screen.getByRole("button", { name: "Practise again" }));
    expect(await screen.findByRole("heading", { name: "Sample question 7?" })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Finish" }));
    await userEvent.click(screen.getByRole("button", { name: "Back to exploring" }));
    expect(screen.queryByTestId("quiz-panel")).toBeNull();
    expect(screen.getByRole("button", { name: /Quiz me/ })).toHaveFocus();
  });

  it("is not modal and shows no hint until asked", async () => {
    await open({ body: { hint: "Think about gates." } });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "outside" })).toBeEnabled();
    expect(screen.queryByText(/Think about gates/)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Hint" }));
    expect(await screen.findByText("Think about gates.")).toBeInTheDocument();
    expect(call(1).url).toBe(`/api/quiz/${START.quiz_id}/hint`);
    await userEvent.click(screen.getByRole("button", { name: "Hint" })); // read again, not fetched again
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sends one answer however often it is pressed", async () => {
    const slow = later();
    await open(slow.reply);
    await userEvent.click(option("second choice 1"));
    await userEvent.click(option("second choice 1"));
    await userEvent.click(option("third choice 1"));
    act(() => q().answer("c"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await act(async () => slow.send(marked(1, true)));
    await userEvent.click(option("third choice 1"));
    act(() => q().answer("a"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(said()).toContain("You have already answered this question.");
  });

  it("offers to guide to the object only when this world has it, after the answer", async () => {
    useExploration.setState({ waypoints: [{ id: "pillar", label: "Ashokan pillar", pos: [1, 0, 2], yaw: 0 }] });
    replies = [{ body: { ...START, question: question(1, { object_id: "pillar" }) } }, { body: marked(1, true) }];
    render(<><QuizButton topicId={TOPIC} /><QuizHost /></>);
    await userEvent.click(screen.getByRole("button", { name: /Quiz me/ }));
    await screen.findByRole("heading", { name: "Sample question 1?" });
    expect(screen.queryByRole("button", { name: "Guide me to it" })).toBeNull();
    await userEvent.click(option("second choice 1"));
    await userEvent.click(await screen.findByRole("button", { name: "Guide me to it" }));
    expect(useTour.getState().target?.waypointId).toBe("pillar");
  });

  it("says that the questions are English when another language is chosen", async () => {
    useVoice.setState({ language: "hi" });
    await open();
    expect(call(0).body.language).toBe("hi");
    expect(screen.getByText(/reviewed in English only/)).toBeInTheDocument();
  });

  it("has no button for topics that are not open yet", () => {
    const { container } = render(<><QuizButton topicId="science.optics" /><QuizButton topicId="nowhere" /></>);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("quiz by keyboard", () => {
  it("answers with A-D or 1-4 while focus is inside and keeps the keys from the player", async () => {
    const player = vi.fn();
    window.addEventListener("keydown", player);
    await open({ body: marked(1, true) }, { body: marked(2, true) });
    expect(screen.getByRole("heading", { name: "Sample question 1?" })).toHaveFocus();
    await userEvent.keyboard("b");
    await screen.findByText("Your answer, correct");
    expect(call(1).body.option_id).toBe("b");
    await userEvent.keyboard("d"); // answered: still not a step sideways, and no second answer
    expect(player).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Next question" }));
    expect(screen.getByRole("heading", { name: "Sample question 2?" })).toHaveFocus();
    await userEvent.keyboard("4");
    await waitFor(() => expect(call(2).body.option_id).toBe("d"));
    await userEvent.keyboard("w");
    expect(player).toHaveBeenCalledTimes(1); // other keys are left alone
    window.removeEventListener("keydown", player);
  });

  it("never reacts to the movement keys outside the card", async () => {
    await open();
    await userEvent.click(screen.getByRole("button", { name: "outside" }));
    await userEvent.keyboard("abcd1234");
    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard("ad");
    fireEvent.keyDown(document.body, { key: "a", code: "KeyA" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ignores held keys and shortcuts", async () => {
    await open();
    const heading = screen.getByRole("heading", { name: "Sample question 1?" });
    fireEvent.keyDown(heading, { key: "a", repeat: true });
    fireEvent.keyDown(heading, { key: "c", ctrlKey: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("closes with Escape and gives focus back", async () => {
    await open();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByTestId("quiz-panel")).toBeNull();
    expect(screen.getByRole("button", { name: /Quiz me/ })).toHaveFocus();
  });

  it("can be used with Tab and Enter alone", async () => {
    await open({ body: marked(1, false) });
    const list = within(screen.getByRole("list", { name: "Answers" }));
    await userEvent.tab();
    expect(list.getAllByRole("button")[0]).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(await screen.findByText("Your answer")).toBeInTheDocument();
  });
});

describe("quiz by voice", () => {
  const spoken = async (...then: Reply[]) => {
    replies = [{ body: START }, ...then];
    render(<><button>outside</button><QuizHost /></>);
    screen.getByRole("button", { name: "outside" }).focus();
    act(() => q().start(TOPIC));
    await screen.findByRole("heading", { name: "Sample question 1?" });
  };

  it("registers the handlers while mounted only", () => {
    const { unmount } = render(<QuizHost />);
    expect(registry.quiz).not.toBeNull();
    expect(registry.quiz!.context()).toBeNull();
    unmount();
    expect(registry.quiz).toBeNull();
  });

  it("gives the conversation the question on screen without any key", async () => {
    await spoken({ body: marked(1, true) });
    expect(q().context()).toEqual({ topic_id: TOPIC, question_id: "q1", question: "Sample question 1?", options: START.question.options, answered: false });
    await act(async () => q().answer("b"));
    expect(q().context()).toMatchObject({ question_id: "q1", answered: true });
    expect(JSON.stringify(q().context())).not.toContain("correct");
  });

  it("runs the whole quiz by voice without moving focus", async () => {
    await spoken({ body: { hint: "Think about gates." } }, { body: marked(1, true) }, { body: marked(2, true) }, { body: marked(3, true) }, { body: { ...START, question: question(9) } });
    act(() => q().control("next"));
    expect(said()).toContain("Choose an answer first");
    act(() => q().control("explain"));
    expect(said()).toContain("I can explain it after you answer");
    await act(async () => q().control("hint"));
    expect(said()).toContain("Hint: Think about gates.");
    useVoice.setState({ turns: [] });
    act(() => q().control("repeat"));
    expect(said()).toContain("Question 1 of 3.");
    for (const n of [1, 2, 3]) {
      await act(async () => q().answer("b"));
      expect(screen.getByText(`Because of fact ${n}.`, { exact: false, selector: "p:not([role])" })).toBeInTheDocument();
      act(() => q().control("explain"));
      expect(said()).toContain(`Because of fact ${n}.`);
      act(() => q().control("next"));
    }
    expect(screen.getByRole("heading", { name: "Your score: 3 of 3" })).toBeInTheDocument();
    expect(q().context()).toBeNull();
    await act(async () => q().control("again"));
    expect(screen.getByRole("heading", { name: "Sample question 9?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "outside" })).toHaveFocus();
    act(() => q().control("finish"));
    expect(screen.getByText("Back to exploring")).toBeInTheDocument();
    act(() => q().control("finish"));
    expect(screen.queryByTestId("quiz-panel")).toBeNull();
  });

  it("refuses unknown options and says when there is no quiz", async () => {
    await spoken();
    act(() => q().answer("z"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    act(() => useQuiz.getState().close());
    act(() => q().answer("a"));
    expect(said()).toContain("There is no quiz question to answer right now.");
    act(() => q().control("next"));
    expect(said()).toContain("No quiz is open.");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("quiz when things go wrong", () => {
  it("cannot start offline, says so and retries", async () => {
    replies = ["offline", { body: START }];
    render(<QuizHost />);
    await act(async () => q().start(TOPIC));
    expect(screen.getByRole("heading", { name: "The quiz could not start" })).toBeInTheDocument();
    expect(screen.getAllByText(/can't reach the quiz server/).length).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Sample question 1?" })).toBeInTheDocument();
  });

  it("never marks an answer itself: a lost answer is sent again, unchanged", async () => {
    await open("offline", { status: 500, body: null }, { body: marked(1, true) });
    await userEvent.click(option("second choice 1"));
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByText(/Your answer|Correct answer/)).toBeNull();
    await userEvent.click(option("third choice 1")); // the first answer may have been counted
    act(() => q().answer("c"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Your answer, correct")).toBeInTheDocument();
    expect([1, 2, 3].map((i) => call(i).body.option_id)).toEqual(["b", "b", "b"]);
  });

  it("starts again when the server no longer has the quiz", async () => {
    await open(error(404, "QUIZ_NOT_FOUND"), { body: { ...START, question: question(5) } });
    await userEvent.click(option("second choice 1"));
    await userEvent.click(await screen.findByRole("button", { name: "Start again" }));
    expect(await screen.findByRole("heading", { name: "Sample question 5?" })).toBeInTheDocument();
  });

  it("lets the learner choose again after a refused option", async () => {
    await open(error(422, "UNKNOWN_OPTION", "Choose one of the options of this question"), { body: marked(1, true) });
    await userEvent.click(option("first choice 1"));
    expect((await screen.findAllByText(/Choose one of the options/)).length).toBeGreaterThan(0);
    await userEvent.click(option("second choice 1"));
    expect(await screen.findByText("Your answer, correct")).toBeInTheDocument();
  });

  it("says when a topic has no questions, and when there were too many requests", async () => {
    replies = [error(404, "QUIZ_NOT_AVAILABLE"), error(429, "RATE_LIMITED")];
    render(<QuizHost />);
    await act(async () => q().start(TOPIC));
    expect(said()).toContain("no reviewed quiz questions");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    await act(async () => q().start(TOPIC));
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("keeps the question usable when a hint fails", async () => {
    await open("offline", { body: { hint: "Think about gates." } }, { body: marked(1, true) });
    await userEvent.click(screen.getByRole("button", { name: "Hint" }));
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Think about gates.")).toBeInTheDocument();
    await userEvent.click(option("second choice 1"));
    expect(await screen.findByText("Your answer, correct")).toBeInTheDocument();
  });

  it("ignores replies that arrive after closing", async () => {
    const answer = later();
    await open(answer.reply);
    await userEvent.click(option("second choice 1"));
    await userEvent.click(screen.getByRole("button", { name: "Close the quiz" }));
    useVoice.setState({ turns: [] });
    await act(async () => answer.send(marked(1, true)));
    expect(useQuiz.getState().phase).toBe("closed");
    expect(said()).toBe("");
  });

  it("ignores a slow start that was replaced by a newer one", async () => {
    const slow = later();
    replies = [slow.reply, { body: { ...START, question: question(2) } }];
    render(<QuizHost />);
    act(() => q().start(TOPIC));
    await act(async () => q().start("history.india.dholavira"));
    await act(async () => slow.send(START));
    expect(screen.getByRole("heading", { name: "Sample question 2?" })).toBeInTheDocument();
  });

  it("ignores a hint for a question that was answered meanwhile", async () => {
    const hint = later();
    await open(hint.reply, { body: marked(1, true) });
    await userEvent.click(screen.getByRole("button", { name: "Hint" }));
    await userEvent.click(option("second choice 1"));
    await screen.findByText("Your answer, correct");
    await act(async () => hint.send({ hint: "Too late." }));
    expect(said()).not.toContain("Too late");
    expect(screen.queryByText("Too late.")).toBeNull();
  });

  it("renders no link for anything but a web address", async () => {
    await open({ body: marked(1, true, { sources: [{ ...SOURCE, url: "javascript:alert(1)" }] }) });
    await userEvent.click(option("second choice 1"));
    expect(await screen.findByText(/Sample source, Sample press/)).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });
});

it("decides nothing about correctness in the browser source", () => {
  for (const file of ["features/quiz/quizStore.ts", "features/quiz/quizApi.ts", "components/quiz/QuizPanel.tsx"]) {
    const src = readFileSync(`src/${file}`, "utf8");
    expect(src).not.toMatch(/answer_?key|fact_ids/i);
    expect(src).not.toMatch(/(history|science|geography)\.[a-z_]+\./); // no question content
  }
});
