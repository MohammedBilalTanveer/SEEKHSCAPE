/** Executing replies: real results, partial actions, quiz and panel commands, context sent with a turn, languages and voices. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIG } from "./fixtures";
import { fakeSpeech } from "./voiceFake";

const apiMock = vi.hoisted(() => ({ publicConfig: vi.fn(), voiceSession: vi.fn(), conversation: vi.fn(), lesson: vi.fn() }));
vi.mock("../api/client", () => ({ api: apiMock, ApiError: class extends Error {} }));

import type { ConversationAction, ConversationResponse } from "../api/types";
import { SharedVoiceDock } from "../components/voice/SharedVoiceDock";
import { registry, type QuizHandlers } from "../features/conversation/worldActions";
import { useTour } from "../features/tours/tourStore";
import { isReplyLanguage, localeOf, preferredFor, readLanguage, scriptLanguage, VOICE_LANGUAGES } from "../features/voice/languages";
import { hasVoiceFor, speak, stopSpeaking, useSpeechStore } from "../features/voice/speech";
import { useVoiceConfig } from "../features/voice/voiceConfig";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { offlineDiscover } from "../features/conversation/catalog";
import { learnerBusy } from "../features/voice/voiceMachine";
import { useExploration } from "../features/exploration/explorationStore";
import { execute, PENDING_TTL_MS, useVoice, useVoiceSession } from "../features/voice/voiceSession";

const base: ConversationResponse = { message: "", language: "en", input_language: "en", intent: "CONTROL_EXPERIMENT", confidence: 0.9, provider: "rules", provider_status: "not_configured", actions: [], requires_confirmation: false, pending_action: null, options: [], sources: [], grounded: false, note: null };
const reply = (r: Partial<ConversationResponse>) => apiMock.conversation.mockResolvedValueOnce({ ...base, ...r });
const v = () => useVoice.getState();
const last = () => v().turns.at(-1)?.text;
const quizContext = { topic_id: "t", question_id: "q1", question: "Which?", options: [{ id: "a", text: "A" }], answered: false };
const quiz = (): QuizHandlers => ({ context: () => quizContext, start: vi.fn(), answer: vi.fn(), control: vi.fn() });
const CONNECT: ConversationAction = { type: "CONTROL_EXPERIMENT", control_id: "lab.connect", params: { from: "battery.pos" }, missing: "to" };
const sent = vi.fn();

function World({ world = "science-lab" }: { world?: string }) {
  useVoiceSession({ context: { subjectId: "science", topicId: "t", worldId: world, missionId: "m1" }, question: "Why?", onSubmit: sent, busy: false, reply: null });
  return null;
}
const turn = async (text: string) => {
  act(() => v().submit(text));
  await act(async () => undefined);
};

beforeEach(() => {
  vi.clearAllMocks();
  apiMock.conversation.mockReset();
  registry.world = {};
  registry.quiz = null;
  registry.navigate = vi.fn();
  useExploration.setState({ worldId: null, inspectingId: null });
  window.history.replaceState(null, "", "/");
  useTour.getState().reset();
  stopSpeaking();
  useSpeechStore.setState({ muted: false, missingVoice: null, speaking: false });
  useVoiceConfig.setState({ config: CONFIG, status: "ready" });
  useVoice.setState({ session: null, text: "", turns: [], language: "en", phase: "idle", handsFree: false, heard: "", review: false, micError: null, error: null, notice: null, inputMethod: "typed", options: [], answerInstead: null, lastSent: "", dockOpen: false });
  v().setPending(null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("what a turn carries", () => {
  it("the experiment as it is now, the quiz question, and the turn's id", async () => {
    let bulb = "off";
    registry.world = { describe: () => ({ bulb }) };
    registry.quiz = quiz();
    bulb = "on";
    reply({});
    await turn("why?");
    expect(apiMock.conversation.mock.calls[0][0]).toMatchObject({ experiment: { bulb: "on" }, quiz: quizContext, utterance_id: expect.any(String) });
  });

  it("a world that cannot describe itself does not block the question", async () => {
    registry.world = { describe: () => { throw new Error("no"); } };
    reply({ message: "Still answered." });
    await turn("why?");
    expect(last()).toBe("Still answered.");
  });

  it("a quiz answer is never graded as a mission explanation when the server is away", async () => {
    registry.quiz = quiz();
    render(<World />);
    apiMock.conversation.mockRejectedValue(new Error("offline"));
    await turn("the second one");
    expect(sent).not.toHaveBeenCalled();
    expect(v().error).toMatch(/can't reach the server/);
  });
});

describe("execution results", () => {
  const control = (fn: () => unknown) => {
    registry.world = { controls: { "lab.switch": fn as never } };
    execute({ type: "CONTROL_EXPERIMENT", control_id: "lab.switch", value: "close", params: { x: "1" } }, "");
  };

  it("speaks the handler's line, its real state once, and its question", () => {
    control(() => ({ status: "completed", say: "Switch closed.", state: "The circuit is still incomplete.", next: "What is missing?" }));
    expect(last()).toBe("Switch closed. The circuit is still incomplete. What is missing?");
    control(() => ({ status: "completed", say: "Closed. The bulb is on.", state: "The bulb is on." }));
    expect(last()).toBe("Closed. The bulb is on.");
  });

  it("passes the parameters", () => {
    const fn = vi.fn(() => "ok");
    control(fn);
    expect(fn).toHaveBeenCalledWith("close", { x: "1" });
  });

  it("announces nothing before the handler has reported: a success line from the server is not spoken", async () => {
    registry.world = { controls: { "lab.switch": () => ({ status: "rejected_invalid_state", say: "The switch is already closed." }) } };
    reply({ message: "Done, the switch is closed!", actions: [{ type: "CONTROL_EXPERIMENT", control_id: "lab.switch", value: "close" }] });
    await turn("close the switch");
    expect(v().turns.map((t) => t.text)).toEqual(["close the switch", "The switch is already closed."]);
  });

  it("a handler that throws becomes a line the learner can act on, never a success", () => {
    control(() => { throw new Error("boom"); });
    expect(last()).toMatch(/didn't work.*try again/);
    expect(v()).toMatchObject({ phase: "error" });
    control(() => "Switch closed.");
    expect(last()).toBe("Switch closed.");
  });

  it("the lifecycle is executing only while the handler runs", () => {
    let during = "";
    control(() => ((during = v().phase), "ok"));
    expect(during).toBe("executing");
    expect(v().phase).toBe("idle");
  });

  it("refuses everything that still misses an argument", () => {
    const fn = vi.fn();
    registry.world = { controls: { "lab.connect": fn } };
    execute(CONNECT, "");
    execute({ type: "OPEN_TOPIC", topic_id: "history.egypt.giza", missing: "value" }, "");
    expect(fn).not.toHaveBeenCalled();
    expect(registry.navigate).not.toHaveBeenCalled();
    expect(last()).toMatch(/one more detail/);
  });

  it("goes to navigating until the new world is there", () => {
    execute({ type: "OPEN_TOPIC", topic_id: "history.egypt.giza" }, "");
    expect(v().phase).toBe("navigating");
    render(<World />);
    expect(v().phase).toBe("idle");
  });

  it("close panel says what really happened", () => {
    const closePanel = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    registry.world = { closePanel };
    execute({ type: "CLOSE_PANEL" }, "");
    expect(last()).toBe("Closed.");
    execute({ type: "CLOSE_PANEL" }, "");
    expect(last()).toBe("There is no open panel to close.");
    useVoice.setState({ dockOpen: true });
    execute({ type: "CLOSE_PANEL" }, "");
    expect(v().dockOpen).toBe(false);
    registry.world = {};
    execute({ type: "CLOSE_PANEL" }, "");
    expect(last()).toBe("There is no open panel to close.");
  });

  it("quiz commands go to the quiz, or explain that there is none", () => {
    execute({ type: "START_QUIZ", topic_id: "t" }, "");
    expect(last()).toMatch(/can't run a quiz here/);
    execute({ type: "QUIZ_ANSWER", value: "a" }, "");
    expect(last()).toMatch(/no quiz question/);
    const q = (registry.quiz = quiz());
    execute({ type: "START_QUIZ", topic_id: "t" }, "");
    execute({ type: "QUIZ_ANSWER", value: "a" }, "");
    execute({ type: "QUIZ_CONTROL", control: "hint" }, "");
    execute({ type: "QUIZ_CONTROL", control: "cheat" }, "");
    expect(q.start).toHaveBeenCalledWith("t");
    expect(q.answer).toHaveBeenCalledWith("a");
    expect(q.control).toHaveBeenCalledTimes(1);
    expect(q.control).toHaveBeenCalledWith("hint");
  });
});

describe("partial actions", () => {
  const ask = async () => {
    reply({ pending_action: CONNECT, requires_confirmation: true, clarification: "Connect the battery to which part?" });
    await turn("connect a wire");
  };

  it("asks for the missing detail, shows it, and sends the partial action back with the answer", async () => {
    render(<><World /><SharedVoiceDock /></>);
    await ask();
    expect(last()).toBe("Connect the battery to which part?");
    expect(screen.getByTestId("voice-caption")).toHaveTextContent("Chirag asks: Connect the battery to which part?");
    expect(screen.queryByRole("button", { name: "Yes" })).toBeNull(); // "yes" would not answer it
    expect(v().phase).toBe("awaiting_confirmation");
    const connect = vi.fn(() => ({ status: "completed" as const, say: "Connected the battery to the switch." }));
    registry.world = { controls: { "lab.connect": connect } };
    reply({ actions: [{ ...CONNECT, params: { from: "battery.pos", to: "switch.a" }, missing: null }] });
    await turn("the switch");
    expect(apiMock.conversation.mock.calls[1][0].pending_action).toEqual(CONNECT);
    expect(connect).toHaveBeenCalledWith(undefined, { from: "battery.pos", to: "switch.a" });
    expect(v()).toMatchObject({ pendingAction: null, clarification: null, phase: "idle" });
  });

  it("can be cancelled on screen, and nothing changes", async () => {
    render(<><World /><SharedVoiceDock /></>);
    await ask();
    fireEvent.click(screen.getByRole("button", { name: "Cancel this action" }));
    expect(v()).toMatchObject({ pendingAction: null, clarification: null, phase: "idle" });
    expect(last()).toMatch(/didn't change anything/);
  });

  it("expires after two minutes", async () => {
    vi.useFakeTimers();
    await ask();
    vi.advanceTimersByTime(PENDING_TTL_MS - 1);
    expect(v().pendingAction).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(v()).toMatchObject({ pendingAction: null, clarification: null, phase: "idle" });
  });

  it("is forgotten when the world changes, on the same page or another", async () => {
    const { rerender } = render(<World />);
    await ask();
    rerender(<World world="sanchi" />);
    expect(v().pendingAction).toBeNull();
    await ask();
    rerender(<></>);
    expect(v().pendingAction).toBeNull();
  });

  it("is not sent when the place it was asked in is gone", async () => {
    registry.world = { conversationWorld: "field-ganga" };
    await ask();
    registry.world = { conversationWorld: "field-monsoon" };
    reply({});
    await turn("yes");
    expect(apiMock.conversation.mock.calls[1][0].pending_action).toBeNull();
  });
});

describe("languages", () => {
  it("has the six languages with their recognition locales, and claims no verified microphone or voice", () => {
    expect(VOICE_LANGUAGES.map((l) => [l.id, l.locale])).toEqual([["en", "en-IN"], ["hi", "hi-IN"], ["hinglish", "hi-IN"], ["kn", "kn-IN"], ["ta", "ta-IN"], ["te", "te-IN"]]);
    expect(localeOf("hinglish", "en-IN")).toBe("en-IN");
    expect(localeOf("auto")).toBe("en-IN");
    for (const l of VOICE_LANGUAGES) expect([l.status.input, l.status.tts]).toEqual(["unverified", "unverified"]);
    expect(VOICE_LANGUAGES.filter((l) => l.status.reply === "supported").map((l) => l.id)).toEqual(["en"]);
  });

  it("recognises scripts; a place name in another script does not change the language", () => {
    expect(["मुझे सीखना है", "ಕಲಿಯಬೇಕು", "கற்றுக்கொள்ள", "నేర్చుకోవాలి", "learn about मोहन now please"].map(scriptLanguage)).toEqual(["hi", "kn", "ta", "te", null]);
  });

  it("Auto follows the words of this turn; a chosen language always wins and never changes by itself", async () => {
    expect(preferredFor("auto", "தமிழ்")).toBe("ta");
    expect(preferredFor("auto", "Mujhe seekhna hai")).toBe("en");
    v().setLanguage("hi");
    reply({ message: "Answer.", language: "en", input_language: "ta" });
    await turn("தமிழில் கேள்வி");
    expect(apiMock.conversation.mock.calls[0][0].preferred_language).toBe("hi");
    expect(v().language).toBe("hi");
    expect(readLanguage()).toBe("hi"); // kept on this device
  });

  it("changes language only on the learner's command, for all six", () => {
    for (const l of VOICE_LANGUAGES) {
      execute({ type: "SET_LANGUAGE", language: l.id }, "");
      expect(v().language).toBe(l.id);
    }
    execute({ type: "SET_LANGUAGE", language: "fr" as never }, "");
    expect(v().language).toBe("te");
    expect(isReplyLanguage("auto")).toBe(false);
  });
});

describe("voices", () => {
  it("uses the language's own voice when it is installed", () => {
    const { spoken } = fakeSpeech(["en-US", "ta_IN", "en-IN"]);
    speak("வணக்கம்", { lang: "ta" });
    expect(spoken[0].voice?.lang).toBe("ta_IN");
    speak("Hello");
    expect(spoken[1].voice?.lang).toBe("en-IN");
  });

  it("never reads Tamil with an English voice: it shows the caption and says so", () => {
    const { spoken } = fakeSpeech(["en-IN", "en-US"]);
    render(<><World /><SharedVoiceDock /></>);
    act(() => v().receive({ message: "வணக்கம், வாருங்கள்" }));
    expect(spoken).toHaveLength(0);
    expect(hasVoiceFor("ta")).toBe(false);
    expect(screen.getByText(/No Tamil voice is installed on this device/)).toBeInTheDocument();
    expect(v().turns.at(-1)?.text).toBe("வணக்கம், வாருங்கள்");
    act(() => speak("Hello"));
    expect(screen.queryByText(/No Tamil voice/)).toBeNull();
  });

  it("waits for a late list of voices before deciding that one is missing", async () => {
    vi.useFakeTimers();
    const list: { lang: string }[] = [];
    const { spoken, synth } = fakeSpeech([]);
    synth.getVoices = () => list;
    speak("नमस्ते", { lang: "hi" });
    list.push({ lang: "hi-IN" });
    await vi.advanceTimersByTimeAsync(400);
    expect(spoken[0].voice?.lang).toBe("hi-IN");
    expect(useSpeechStore.getState().missingVoice).toBeNull();
  });

  it("English lesson text inside a Hindi conversation is read by an English voice", () => {
    const { spoken } = fakeSpeech(["hi-IN", "en-IN"]);
    speak("The bulb glows.", { lang: "hi" });
    expect(spoken[0].voice?.lang).toBe("en-IN");
  });

  it("muted or absent speech still captions", async () => {
    const { spoken } = fakeSpeech(["en-IN"]);
    useSpeechStore.setState({ muted: true });
    reply({ message: "Written only." });
    await turn("hello");
    await waitFor(() => expect(last()).toBe("Written only."));
    expect(spoken).toHaveLength(0);
  });
});

describe("a reply belongs to the place it was asked in", () => {
  const held = () => {
    let answer!: (r: ConversationResponse) => void;
    apiMock.conversation.mockImplementationOnce(() => new Promise((r) => (answer = r)));
    return (r: Partial<ConversationResponse>) => act(async () => answer({ ...base, ...r }));
  };

  it("is dropped when the address changed while waiting", async () => {
    const fn = vi.fn();
    registry.world = { controls: { "lab.switch": fn } };
    const answer = held();
    act(() => v().submit("close it"));
    window.history.replaceState(null, "", "/history/ancient-egypt?place=interior");
    await answer({ message: "Old", actions: [{ type: "CONTROL_EXPERIMENT", control_id: "lab.switch" }], pending_action: CONNECT });
    expect(fn).not.toHaveBeenCalled();
    expect(v().pendingAction).toBeNull();
    expect(v().notice).toMatch(/moved to another place/);
  });

  it("is aborted when the page switches world without unmounting, with its choices", async () => {
    render(<World />);
    useExploration.setState({ worldId: "giza" });
    v().setPending({ type: "OPEN_TOPIC", topic_id: "history.egypt.giza" });
    const answer = held();
    act(() => v().submit("tell me"));
    useVoice.setState({ options: [{ topic_id: "x", title: "X" }] });
    act(() => useExploration.setState({ worldId: "pyramid-interior" }));
    expect((apiMock.conversation.mock.calls[0][1] as AbortSignal).aborted).toBe(true);
    expect(v()).toMatchObject({ pendingAction: null, options: [], phase: "idle" });
    await answer({ message: "Old" });
    expect(last()).toBe("tell me");
  });

  it("is aborted on a change of query in the router", async () => {
    let go!: (to: string) => void;
    const Nav = () => ((go = useNavigate()), null);
    render(<MemoryRouter initialEntries={["/history/india?site=sanchi"]}><Nav /><SharedVoiceDock /></MemoryRouter>);
    act(() => v().setPending(CONNECT));
    held();
    act(() => v().submit("tell me"));
    act(() => go("/history/india?site=dholavira"));
    expect((apiMock.conversation.mock.calls[0][1] as AbortSignal).aborted).toBe(true);
    expect(v().pendingAction).toBeNull();
  });

  it("an action for another world is refused; null and * are fine", () => {
    render(<World />);
    const fn = vi.fn(() => "ran");
    registry.world = { controls: { "lab.switch": fn } };
    execute({ type: "CONTROL_EXPERIMENT", control_id: "lab.switch", world_id: "giza" }, "");
    expect(fn).not.toHaveBeenCalled();
    expect(last()).toMatch(/another place/);
    for (const world_id of [null, "*", "science-lab"]) execute({ type: "CONTROL_EXPERIMENT", control_id: "lab.switch", world_id }, "");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it.each([
    ["/history/ancient-egypt?place=interior", "history.egypt.giza", "/history/ancient-egypt"],
    ["/history/ancient-egypt", "history.egypt.great_pyramid", "/history/ancient-egypt?place=interior"],
    ["/history/ancient-egypt?place=giza", "history.egypt.giza", null],
    ["/history/india", "history.india.mohenjo_daro", null],
    ["/geography/explorer?trip=ganga&view=field", "geography.ganga", null],
  ])("from %s, %s goes to %s", (at, topic_id, to) => {
    window.history.replaceState(null, "", at);
    execute({ type: "OPEN_TOPIC", topic_id }, "");
    if (to) expect(registry.navigate).toHaveBeenCalledWith(to);
    else expect(registry.navigate).not.toHaveBeenCalled();
  });

  it("moves when the address is right but the page shows another place", () => {
    window.history.replaceState(null, "", "/history/ancient-egypt");
    render(<World world="pyramid-interior" />);
    execute({ type: "OPEN_TOPIC", topic_id: "history.egypt.giza" }, "");
    expect(registry.navigate).toHaveBeenCalledWith("/history/ancient-egypt");
  });
});

describe("a refused message is not an offline server", () => {
  it.each([400, 422, 429])("%s keeps the words, says so, and guesses nothing", async (status) => {
    render(<World />);
    apiMock.conversation.mockRejectedValue(Object.assign(new Error("x"), { status }));
    await turn("Take me inside the Great Pyramid");
    expect(registry.navigate).not.toHaveBeenCalled();
    expect(sent).not.toHaveBeenCalled();
    expect(v()).toMatchObject({ phase: "error", text: "Take me inside the Great Pyramid" });
    expect(v().error).not.toMatch(/reach the server/);
  });

  it.each([0, 500, 503])("%s uses the offline path", async (status) => {
    apiMock.conversation.mockRejectedValue(Object.assign(new Error("x"), { status }));
    await turn("Take me inside the Great Pyramid");
    expect(registry.navigate).toHaveBeenCalledWith("/history/ancient-egypt?place=interior");
  });

  it("clips what the server limits", async () => {
    useExploration.setState({ inspectingId: "i".repeat(90) });
    registry.world = { describe: () => ({ long: "x".repeat(500) }) };
    window.history.replaceState(null, "", `/?q=${"r".repeat(400)}`);
    useVoice.setState({ session: { context: { subjectId: "s", topicId: "t", worldId: "w", missionId: "m", currentObjective: "o".repeat(900) }, question: null, onSubmit: sent, busy: false, reply: null } });
    reply({});
    await turn("hello");
    const body = apiMock.conversation.mock.calls[0][0];
    expect([body.inspected_object_id.length, body.route.length, body.objective.length, body.experiment.long.length]).toEqual([64, 200, 400, 200]);
  });

  it("text over the limit is kept for shortening, not cut or sent", async () => {
    await turn("a".repeat(1001));
    expect(apiMock.conversation).not.toHaveBeenCalled();
    expect(v().text).toHaveLength(1001);
    expect(v().notice).toMatch(/too long/);
  });
});

describe("offline discovery", () => {
  it.each([
    "do not take me to the great pyramid", "don't take me to the great pyramid", "don’t show me the great pyramid", "never open the great pyramid", "great pyramid mat dikhao", "great pyramid nahi dikhao",
    "great pyramid मत dikhao", "great pyramid नहीं dikhao", "great pyramid ಬೇಡ open", "great pyramid வேண்டாம் open", "great pyramid వద్దు open",
    "what will you show me in the great pyramid", "why do they open the great pyramid", "great pyramid ke baare mein kya dikhao", "great pyramid क्यों dikhao", "great pyramid ಏಕೆ open", "great pyramid ஏன் open", "great pyramid ఎందుకు open", "let's go to the great pyramid?",
  ])("does not move: %s", (t) => expect(offlineDiscover(t)).toBeNull());
  it.each(["take me to the great pyramid", "Can you take me to the great pyramid?", "great pyramid dikhao", "I want to learn about the great pyramid"])("moves: %s", (t) => expect(offlineDiscover(t)?.id).toBe("history.egypt.great_pyramid"));
});

it("says when the learner is busy, for automatic tours", () => {
  expect((["idle", "guiding", "speaking", "paused"] as const).some(learnerBusy)).toBe(false);
  expect((["listening", "requesting_permission", "transcribing", "reviewing", "understanding", "thinking", "awaiting_confirmation", "quiz", "executing", "navigating", "error"] as const).every(learnerBusy)).toBe(true);
});

it("a long reply is not cut and can be scrolled with the keyboard", () => {
  render(<><World /><SharedVoiceDock /></>);
  const long = "All of these words are needed. ".repeat(40).trim();
  act(() => useVoice.setState({ clarification: long }));
  const p = screen.getByTestId("voice-caption").querySelector("p")!;
  expect(p).toHaveTextContent(long);
  expect(p.className).not.toMatch(/line-clamp|truncate/);
  expect(p).toHaveAttribute("tabindex", "0");
});
