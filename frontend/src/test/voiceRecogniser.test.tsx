/** The shared microphone: lifecycle, auto-send, review, errors, duplicates, stale replies, hands-free and barge-in. */
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIG } from "./fixtures";
import { FakeRecognition, fakeSpeech, setVisibility } from "./voiceFake";

const apiMock = vi.hoisted(() => ({ publicConfig: vi.fn(), voiceSession: vi.fn(), conversation: vi.fn(), lesson: vi.fn() }));
vi.mock("../api/client", () => ({ api: apiMock, ApiError: class extends Error {} }));

import type { ConversationResponse } from "../api/types";
import { SharedVoiceDock } from "../components/voice/SharedVoiceDock";
import { registry } from "../features/conversation/worldActions";
import { useTour } from "../features/tours/tourStore";
import { claimMic, END_SILENCE_MS, releaseMic, RESUME_DELAY_MS, setHandsFree, stopAll, stopListening, talk } from "../features/voice/recogniser";
import { speak, stopSpeaking, useSpeechStore } from "../features/voice/speech";
import { useVoiceConfig } from "../features/voice/voiceConfig";
import { useVoiceControls, type VoiceLifecycle } from "../features/voice/voiceControls";
import { canGo, MIC_STATES, RESTING, STATUS_TEXT } from "../features/voice/voiceMachine";
import { chiragSays, newUtteranceId, useVoice, useVoiceSession } from "../features/voice/voiceSession";

const base: ConversationResponse = { message: "Reply.", language: "en", input_language: "en", intent: "GENERAL_QA", confidence: 0.9, provider: "rules", provider_status: "not_configured", actions: [], requires_confirmation: false, pending_action: null, options: [], sources: [], grounded: false, note: null };
const v = () => useVoice.getState();
const mic = () => FakeRecognition.last;
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** One spoken sentence, from the click to the silence after it. */
const sayAloud = async (text: string, confidence?: number) => {
  act(() => talk());
  act(() => mic().onstart?.());
  act(() => mic().hear({ text, confidence }));
  await wait(END_SILENCE_MS);
};
function World() {
  useVoiceSession({ context: { subjectId: "science", topicId: "t", worldId: "science-lab", missionId: "" }, question: "Why?", onSubmit: vi.fn(), busy: false, reply: null });
  return null;
}
const field = () => screen.getByLabelText("Your answer to Chirag") as HTMLTextAreaElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  apiMock.conversation.mockReset().mockResolvedValue(base);
  FakeRecognition.all = [];
  vi.stubGlobal("SpeechRecognition", FakeRecognition);
  setVisibility("visible");
  registry.world = {};
  registry.quiz = null;
  useTour.getState().reset();
  stopSpeaking();
  useSpeechStore.setState({ muted: false, missingVoice: null, speaking: false });
  useVoiceConfig.setState({ config: CONFIG, status: "ready" });
  useVoice.setState({ session: null, text: "", turns: [], language: "en", phase: "idle", handsFree: false, heard: "", review: false, micError: null, error: null, notice: null, inputMethod: "typed", options: [], answerInstead: null, lastSent: "", dockOpen: false });
  v().setPending(null);
});
afterEach(() => {
  stopAll();
  v().cancel();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("state machine", () => {
  const ALL = Object.keys(STATUS_TEXT) as VoiceLifecycle[];
  it("knows the fifteen canonical states, and every one can be left for rest", () => {
    expect(ALL).toHaveLength(15);
    for (const from of ALL) for (const to of RESTING) expect(canGo(from, to)).toBe(true);
  });

  it("never opens the microphone into speech, or speech into the microphone", () => {
    for (const m of MIC_STATES) expect(canGo(m, "speaking")).toBe(false);
    expect(canGo("speaking", "listening")).toBe(false);
    for (const from of ALL.filter((x) => !MIC_STATES.includes(x))) expect(canGo(from, "listening")).toBe(false);
    expect(canGo("idle", "requesting_permission")).toBe(true);
    expect(canGo("idle", "thinking")).toBe(false);
    expect(canGo("thinking", "speaking")).toBe(false);
  });

  it("refuses an illegal change and leaves the state alone", () => {
    expect(v().go("listening")).toBe(false);
    expect(v().phase).toBe("idle");
    expect(v().go("requesting_permission")).toBe(true);
  });

  it("walks one spoken turn through the whole lifecycle", async () => {
    fakeSpeech(["en-IN"]);
    const seen: string[] = [];
    const off = useVoice.subscribe((s, p) => s.phase !== p.phase && seen.push(s.phase));
    await sayAloud("what is a circuit", 0.9);
    await wait(0);
    off();
    expect(seen).toEqual(["requesting_permission", "listening", "transcribing", "understanding", "thinking", "idle"]);
  });

  it("names the quiet moments: a pending question, a quiz, a tour, a paused tour", () => {
    useTour.getState().begin("mohenjo_daro_intro");
    expect(v().phase).toBe("guiding");
    useTour.getState().pause();
    expect(v().phase).toBe("paused");
    registry.quiz = { context: () => ({ topic_id: "t", question_id: "q", question: "?", options: [], answered: false }), start: vi.fn(), answer: vi.fn(), control: vi.fn() };
    v().settle();
    expect(v().phase).toBe("quiz");
    v().setPending({ type: "OPEN_TOPIC", topic_id: "x" });
    v().settle();
    expect(v().phase).toBe("awaiting_confirmation");
  });
});

describe("one spoken turn", () => {
  it("opens nothing before a click, then sends a confident sentence by itself, with its id and confidence", async () => {
    render(<><World /><SharedVoiceDock /></>);
    expect(FakeRecognition.all).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Talk to Chirag" }));
    expect(v().phase).toBe("requesting_permission");
    act(() => mic().onstart?.());
    act(() => mic().hear({ text: "why does the", final: false }));
    expect(screen.getByTestId("voice-caption")).toHaveTextContent("You: why does the"); // interim words are visible
    act(() => mic().hear({ text: "why does the bulb glow", confidence: 0.93 }));
    expect(apiMock.conversation).not.toHaveBeenCalled(); // still inside the pause
    await wait(END_SILENCE_MS);
    expect(apiMock.conversation).toHaveBeenCalledTimes(1);
    expect(apiMock.conversation.mock.calls[0][0]).toMatchObject({ text: "why does the bulb glow", input_method: "browser_speech", confidence: 0.93, utterance_id: expect.stringMatching(/^[A-Za-z0-9_-]{8,64}$/) });
    expect(screen.queryByRole("button", { name: "Send to Chirag" })).toBeNull();
  });

  it("sends no confidence when the browser gives none (it reports 0)", async () => {
    await sayAloud("close the switch");
    expect(apiMock.conversation.mock.calls[0][0]).not.toHaveProperty("confidence");
  });

  it("a pause inside an explanation does not end the turn", async () => {
    act(() => talk());
    act(() => mic().hear({ text: "The bulb glows" }));
    await wait(END_SILENCE_MS - 200);
    act(() => mic().hear({ text: "The bulb glows" }, { text: "because the circuit is closed" }));
    await wait(END_SILENCE_MS - 200);
    expect(apiMock.conversation).not.toHaveBeenCalled();
    await wait(300);
    expect(apiMock.conversation.mock.calls[0][0].text).toBe("The bulb glows because the circuit is closed");
  });

  it("an unsure transcript is shown to edit, and goes only when the learner sends it", async () => {
    render(<><World /><SharedVoiceDock /></>);
    await sayAloud("connect the battle", 0.4);
    expect(apiMock.conversation).not.toHaveBeenCalled();
    expect(v().phase).toBe("reviewing");
    expect(field().value).toBe("connect the battle");
    expect(screen.getByText(/I am not sure/)).toBeInTheDocument();
    fireEvent.change(field(), { target: { value: "connect the battery" } });
    fireEvent.click(screen.getByRole("button", { name: "Send to Chirag" }));
    expect(apiMock.conversation.mock.calls[0][0]).toMatchObject({ text: "connect the battery", input_method: "browser_speech" });
    expect(apiMock.conversation.mock.calls[0][0]).not.toHaveProperty("confidence");
  });

  it("the review boundary is 0.55, and reviewed words can be thrown away or said again", async () => {
    await sayAloud("fine", 0.55);
    expect(apiMock.conversation).toHaveBeenCalledTimes(1);
    await wait(0);
    render(<><World /><SharedVoiceDock /></>);
    await sayAloud("unsure", 0.54);
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(v()).toMatchObject({ phase: "idle", text: "", review: false });
    await sayAloud("unsure again", 0.3);
    fireEvent.click(screen.getByRole("button", { name: /Try again/ }));
    expect(v()).toMatchObject({ phase: "requesting_permission", text: "" });
  });

  it("words added to something already typed are reviewed, not sent", async () => {
    v().setText("The drains", "typed");
    await sayAloud("carried water", 0.95);
    expect(v().text).toBe("The drains carried water");
    expect(apiMock.conversation).not.toHaveBeenCalled();
  });

  it("typed text keeps its Send button and is never sent by itself", async () => {
    render(<><World /><SharedVoiceDock /></>);
    fireEvent.change(field(), { target: { value: "typed words" } });
    await wait(10000);
    expect(apiMock.conversation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Send to Chirag" }));
    expect(apiMock.conversation).toHaveBeenCalledTimes(1);
  });

  it("the Stop button finishes the turn; Escape drops it", async () => {
    act(() => talk());
    act(() => mic().hear({ text: "open the switch", confidence: 0.9 }));
    act(() => stopListening());
    expect(apiMock.conversation).toHaveBeenCalledTimes(1);
    await wait(0);
    act(() => talk());
    act(() => mic().hear({ text: "never mind", confidence: 0.9 }));
    const world = vi.fn();
    window.addEventListener("keydown", world);
    act(() => void fireEvent.keyDown(document.body, { key: "Escape" }));
    expect(world).not.toHaveBeenCalled(); // it does not also open the pause menu
    expect(v()).toMatchObject({ phase: "idle", heard: "" });
    act(() => void fireEvent.keyDown(document.body, { key: "Escape" }));
    expect(world).toHaveBeenCalledTimes(1); // nothing to stop: the world gets its key
    window.removeEventListener("keydown", world);
    expect(apiMock.conversation).toHaveBeenCalledTimes(1);
  });

  it("a hidden page closes the microphone and sends nothing", async () => {
    act(() => talk());
    act(() => mic().hear({ text: "secret words", confidence: 0.99 }));
    act(() => setVisibility("hidden"));
    await wait(5000);
    expect(apiMock.conversation).not.toHaveBeenCalled();
    expect(v()).toMatchObject({ phase: "reviewing", text: "secret words", review: true });
    act(() => talk());
    expect(FakeRecognition.all).toHaveLength(1); // and it does not open while hidden
  });

  it("there is one microphone for everyone: a second start is ignored", () => {
    act(() => talk());
    const home = renderHook(() => useVoiceControls());
    act(() => home.result.current.talk());
    expect(FakeRecognition.all).toHaveLength(1);
    expect(home.result.current).toMatchObject({ micSupported: true, lifecycle: "requesting_permission", status: "Waiting for the microphone..." });
    const wispr = { cancel: vi.fn() };
    act(() => expect(claimMic(wispr)).toBe(true)); // the Wispr recording takes over
    expect(mic().running).toBe(false);
    act(() => talk());
    expect(FakeRecognition.all).toHaveLength(1);
    act(() => releaseMic(wispr));
  });

  it("asks the recogniser for the chosen language", () => {
    for (const [lang, locale] of [["en", "en-IN"], ["hi", "hi-IN"], ["hinglish", "hi-IN"], ["kn", "kn-IN"], ["ta", "ta-IN"], ["te", "te-IN"]] as const) {
      v().setLanguage(lang);
      act(() => talk());
      expect(mic().lang).toBe(locale);
      act(() => void stopAll());
    }
  });
});

describe("when the microphone cannot help", () => {
  for (const [code, text] of [["not-allowed", /permission was blocked/], ["audio-capture", /No microphone was found/], ["network", /internet connection/], ["no-speech", /No speech was heard/], ["strange", /stopped with an error/]] as const)
    it(`${code}: says why and leaves typing ready`, () => {
      render(<><World /><SharedVoiceDock /></>);
      fireEvent.click(screen.getByRole("button", { name: "Talk to Chirag" }));
      act(() => mic().fail(code));
      expect(v().phase).toBe("error");
      expect(screen.getByRole("alert")).toHaveTextContent(text);
      expect(screen.getByRole("alert")).toHaveTextContent(/type/i);
      fireEvent.change(field(), { target: { value: "typed" } });
      fireEvent.click(screen.getByRole("button", { name: "Send to Chirag" }));
      expect(apiMock.conversation).toHaveBeenCalledTimes(1);
    });

  it("silence ends the turn with an explanation", async () => {
    act(() => talk());
    await wait(10000);
    expect(v().micError).toMatch(/No speech was heard/);
    expect(v().phase).toBe("error");
  });

  it("words heard before a connection error are kept for review", () => {
    act(() => talk());
    act(() => mic().hear({ text: "half a sentence", confidence: 0.9 }));
    act(() => mic().fail("network"));
    expect(v()).toMatchObject({ text: "half a sentence", review: true });
    expect(apiMock.conversation).not.toHaveBeenCalled();
  });

  it("a browser without recognition has no Talk button, and talk() explains", () => {
    vi.stubGlobal("SpeechRecognition", undefined);
    render(<><World /><SharedVoiceDock /></>);
    expect(screen.queryByRole("button", { name: "Talk to Chirag" })).toBeNull();
    expect(field()).toBeEnabled();
    const { result } = renderHook(() => useVoiceControls());
    expect(result.current.micSupported).toBe(false);
    act(() => result.current.talk());
    expect(result.current.error).toMatch(/no speech recognition/);
    act(() => result.current.submitText("hello"));
    expect(apiMock.conversation).toHaveBeenCalledTimes(1);
  });
});

describe("duplicates and stale replies", () => {
  it("gives every turn its own id, with a fallback for browsers without randomUUID", () => {
    expect(newUtteranceId()).not.toBe(newUtteranceId());
    vi.stubGlobal("crypto", {});
    expect(newUtteranceId()).toMatch(/^[A-Za-z0-9_-]{8,64}$/);
  });

  it("the same id is handled once", async () => {
    act(() => v().submit("hello", { utteranceId: "same-id-1" }));
    await wait(0);
    act(() => v().submit("hello", { utteranceId: "same-id-1" }));
    expect(apiMock.conversation).toHaveBeenCalledTimes(1);
  });

  it("a double click is one turn, and the same words later are a new one", async () => {
    act(() => (v().submit("hello"), v().submit("hello")));
    expect(apiMock.conversation).toHaveBeenCalledTimes(1);
    await wait(0);
    act(() => v().submit("hello"));
    expect(apiMock.conversation).toHaveBeenCalledTimes(2);
  });

  it("a newer turn aborts the older one, whose reply and actions are dropped", async () => {
    const answers: ((r: ConversationResponse) => void)[] = [];
    apiMock.conversation.mockImplementation(() => new Promise((r) => answers.push(r)));
    const control = vi.fn(() => "done");
    registry.world = { controls: { "lab.switch": control } };
    act(() => v().submit("first"));
    act(() => v().submit("second"));
    expect((apiMock.conversation.mock.calls[0][1] as AbortSignal).aborted).toBe(true);
    await act(async () => answers[0]({ ...base, message: "Old", actions: [{ type: "CONTROL_EXPERIMENT", control_id: "lab.switch", value: "close" }] }));
    expect(control).not.toHaveBeenCalled();
    expect(v().phase).toBe("thinking");
    await act(async () => answers[1]({ ...base, message: "New" }));
    expect(v().turns.map((t) => t.text)).toEqual(["first", "second", "New"]);
  });

  it("a reply that carries another turn's id is dropped and the words are kept", async () => {
    apiMock.conversation.mockResolvedValue({ ...base, message: "Wrong", utterance_id: "someone-else" });
    act(() => v().submit("mine"));
    await wait(0);
    expect(v()).toMatchObject({ phase: "error", text: "mine" });
    expect(v().turns.some((t) => t.text === "Wrong")).toBe(false);
  });

  it("pressing Talk while Chirag thinks drops the answer that is coming", async () => {
    let answer!: (r: ConversationResponse) => void;
    apiMock.conversation.mockImplementation(() => new Promise((r) => (answer = r)));
    act(() => v().submit("first"));
    act(() => talk());
    expect(v()).toMatchObject({ phase: "requesting_permission", text: "" });
    await act(async () => answer({ ...base, message: "Too late" }));
    expect(v().turns.some((t) => t.text === "Too late")).toBe(false);
  });
});

describe("speech and the microphone never overlap", () => {
  it("barge-in: Talk stops Chirag at once", () => {
    const { spoken, synth } = fakeSpeech(["en-IN"]);
    chiragSays("A long explanation.");
    act(() => spoken[0].onstart?.());
    expect(v().phase).toBe("speaking");
    synth.cancel.mockClear();
    act(() => talk());
    expect(synth.cancel).toHaveBeenCalled();
    expect(useSpeechStore.getState().speaking).toBe(false);
    expect(v().phase).toBe("requesting_permission");
    act(() => spoken[0].onend?.()); // the browser reports the cancelled line late
    expect(v().phase).toBe("requesting_permission");
  });

  it("a line that arrives while the learner speaks is captioned, not spoken", () => {
    const { spoken } = fakeSpeech(["en-IN"]);
    act(() => talk());
    act(() => chiragSays("Here is the drain."));
    expect(spoken).toHaveLength(0);
    expect(v().turns.at(-1)?.text).toBe("Here is the drain.");
    expect(mic().running).toBe(true);
  });

  it("a new line replaces the old one, and the old one's end is ignored", () => {
    const { spoken } = fakeSpeech(["en-IN"]);
    speak("One.");
    act(() => spoken[0].onstart?.());
    speak("Two.");
    act(() => spoken[1].onstart?.());
    act(() => spoken[0].onend?.());
    expect(useSpeechStore.getState().speaking).toBe(true);
    act(() => spoken[1].onend?.());
    expect(v().phase).toBe("idle");
  });
});

describe("hands-free", () => {
  const on = () => act(() => setHandsFree(true));

  it("is off until the learner switches it on, shows itself, and has a stop button", () => {
    expect(v().handsFree).toBe(false);
    render(<><World /><SharedVoiceDock /></>);
    on();
    expect(FakeRecognition.all).toHaveLength(1);
    const stop = screen.getByRole("button", { name: /Stop hands-free/ });
    fireEvent.click(stop);
    expect(v().handsFree).toBe(false);
    expect(mic().running).toBe(false);
  });

  it("listens again after a reply, but only once Chirag has finished and a moment has passed", async () => {
    const { spoken } = fakeSpeech(["en-IN"]);
    on();
    act(() => mic().hear({ text: "what is a switch", confidence: 0.9 }));
    await wait(END_SILENCE_MS);
    expect(spoken.at(-1)?.text).toBe("Reply.");
    act(() => spoken.at(-1)!.onstart?.());
    expect(v().phase).toBe("speaking");
    await wait(20000);
    expect(FakeRecognition.all).toHaveLength(1); // never while speaking
    act(() => spoken.at(-1)!.onend?.());
    await wait(RESUME_DELAY_MS - 50);
    expect(FakeRecognition.all).toHaveLength(1);
    await wait(100);
    expect(FakeRecognition.all).toHaveLength(2);
    expect(v().phase).toBe("requesting_permission");
  });

  it("an idle hands-free microphone gives way when Chirag speaks by himself (a tour)", async () => {
    const { spoken } = fakeSpeech(["en-IN"]);
    on();
    act(() => chiragSays("Here is the Great Bath."));
    expect(mic().running).toBe(false);
    act(() => spoken[0].onstart?.());
    act(() => spoken[0].onend?.());
    await wait(RESUME_DELAY_MS);
    expect(FakeRecognition.all).toHaveLength(2);
  });

  it("stops after two silent turns instead of looping", async () => {
    on();
    await wait(60000);
    expect(FakeRecognition.all).toHaveLength(2);
    expect(v().handsFree).toBe(false);
    expect(v().notice).toMatch(/heard nothing/);
  });

  it("stops on an error", async () => {
    on();
    act(() => mic().fail("network"));
    expect(v().handsFree).toBe(false);
    await wait(10000);
    expect(FakeRecognition.all).toHaveLength(1);
  });

  it("stops when the server cannot be reached", async () => {
    apiMock.conversation.mockRejectedValue(new Error("offline"));
    on();
    act(() => mic().hear({ text: "what is a switch", confidence: 0.9 }));
    await wait(END_SILENCE_MS);
    expect(v().phase).toBe("error");
    expect(v().handsFree).toBe(false);
  });

  it("stops when the page is hidden and does not come back by itself", async () => {
    on();
    act(() => setVisibility("hidden"));
    expect(v().handsFree).toBe(false);
    act(() => setVisibility("visible"));
    await wait(10000);
    expect(FakeRecognition.all).toHaveLength(1);
    expect(v().notice).toMatch(/hidden/);
  });

  it("Escape stops it", () => {
    on();
    act(() => void fireEvent.keyDown(document.body, { key: "Escape" }));
    expect(v().handsFree).toBe(false);
    expect(mic().running).toBe(false);
  });

  it("waits while the learner is typing or reviewing", async () => {
    on();
    act(() => mic().hear({ text: "unsure", confidence: 0.2 }));
    await wait(END_SILENCE_MS + 10000);
    expect(v().phase).toBe("reviewing");
    expect(FakeRecognition.all).toHaveLength(1);
    act(() => v().discard());
    await wait(RESUME_DELAY_MS);
    expect(FakeRecognition.all).toHaveLength(2);
  });

  it("is not remembered: nothing about it is stored", () => {
    on();
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/hands/i);
  });
});
