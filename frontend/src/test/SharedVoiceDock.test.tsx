import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIG } from "./fixtures";

const apiMock = vi.hoisted(() => ({ publicConfig: vi.fn(), voiceSession: vi.fn(), conversation: vi.fn(), lesson: vi.fn() }));
vi.mock("../api/client", () => ({ api: apiMock, ApiError: class extends Error {} }));

import { SharedVoiceDock } from "../components/voice/SharedVoiceDock";
import { useHomePanel } from "../features/voice/homePanel";
import { useVoiceConfig } from "../features/voice/voiceConfig";
import { useVoice, useVoiceSession, type LearningContext, type VoiceReply } from "../features/voice/voiceSession";
import { WisprApiSession } from "../features/voice/wisprApiClient";

const sent = vi.fn<(text: string, ctx: LearningContext) => void>();

function World({ subject, object = null, reply = null, error = null, question = "Why?" }: { subject: string; object?: string | null; reply?: VoiceReply | null; error?: string | null; question?: string }) {
  useVoiceSession({
    context: { subjectId: subject, topicId: "t", worldId: `${subject}-world`, missionId: "m1", focusedObjectId: object, observedState: { bulb_on: true } },
    question,
    onSubmit: sent,
    busy: false,
    error,
    reply,
  });
  return null;
}
const field = () => screen.getByLabelText("Your answer to Chirag") as HTMLTextAreaElement;
const send = () => screen.getByRole("button", { name: "Send to Chirag" });
export const ANSWER = { message: "", language: "en", input_language: "en", intent: "ANSWER_MISSION", confidence: 0.7, provider: "rules", provider_status: "not_configured", actions: [{ type: "SUBMIT_MISSION_ANSWER" }], requires_confirmation: false, pending_action: null, options: [], sources: [], grounded: false, note: null };

beforeEach(() => {
  vi.clearAllMocks();
  apiMock.conversation.mockResolvedValue(ANSWER);
  useVoiceConfig.setState({ config: CONFIG, status: "ready" });
  useVoice.setState({ session: null, text: "", turns: [], followUp: null, lastSent: "", language: "en", phase: "idle", pendingAction: null, options: [], answerInstead: null, error: null, dockOpen: false });
});

describe("shared voice dock", () => {
  it("is a Talk to Chirag button outside worlds, and the same dock for every subject", () => {
    const { rerender } = render(<SharedVoiceDock />);
    expect(screen.getByRole("button", { name: "Talk to Chirag" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Your answer to Chirag")).toBeNull();
    for (const s of ["science", "history", "geography"]) {
      rerender(<><World subject={s} question={`Question for ${s}`} /><SharedVoiceDock /></>);
      act(() => undefined);
      expect(screen.getAllByLabelText("Your answer to Chirag")).toHaveLength(1);
      expect(screen.getByText(`Question for ${s}`)).toBeInTheDocument();
    }
  });

  it("sends typed text with the world, mission, focused object and observed state", async () => {
    render(<><World subject="history" object="drain" /><SharedVoiceDock /></>);
    await userEvent.type(field(), "It carries waste water");
    await userEvent.click(send());
    await waitFor(() => expect(sent).toHaveBeenCalledTimes(1));
    // one conversation endpoint, with the world context
    expect(apiMock.conversation.mock.calls[0][0]).toMatchObject({ text: "It carries waste water", mission_id: "m1", input_method: "typed", tour_active: false });
    const [text, ctx] = sent.mock.calls[0];
    expect(text).toBe("It carries waste water");
    expect(ctx).toMatchObject({ subjectId: "history", worldId: "history-world", missionId: "m1", focusedObjectId: "drain", observedState: { bulb_on: true }, language: "en" });
  });

  it("accepts text inserted in one input event (desktop dictation) and keeps it editable before sending", async () => {
    render(<><World subject="science" /><SharedVoiceDock /></>);
    await userEvent.click(field());
    fireEvent.change(field(), { target: { value: "The bulb glows because the circuit is a complete closed path." } });
    expect(screen.getByText(/New text added. Review and edit/)).toBeInTheDocument();
    expect(sent).not.toHaveBeenCalled();
    await userEvent.type(field(), " Edited.");
    await userEvent.click(send());
    await waitFor(() => expect(sent).toHaveBeenCalled());
    expect(sent.mock.calls[0][0]).toMatch(/closed path\. Edited\.$/);
  });

  it("shows Wispr desktop instructions with the configured shortcut and makes no detection claim", async () => {
    render(<><World subject="science" /><SharedVoiceDock /></>);
    await userEvent.click(screen.getByRole("button", { name: /Show conversation/ }));
    expect(screen.getByText(/use Wispr Flow on this computer/i)).toBeInTheDocument();
    expect(screen.getByText("Caps Lock")).toBeInTheDocument();
    expect(screen.queryByText(/detected|connected/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Direct Wispr API voice: not configured/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Speak \(Wispr API\)/ })).not.toBeInTheDocument();
  });

  it("captions Chirag's reply, asks the follow-up next and clears the box", () => {
    const { rerender } = render(<><World subject="egypt" /><SharedVoiceDock /></>);
    fireEvent.change(field(), { target: { value: "abc" } });
    rerender(<><World subject="egypt" reply={{ message: "Good start.", followUp: "What about the roof?" }} /><SharedVoiceDock /></>);
    expect(useVoice.getState().turns.at(-1)?.text).toBe("Good start. What about the roof?");
    expect(screen.getByText("What about the roof?")).toBeInTheDocument();
    expect(field().value).toBe("");
  });

  it("returns the student's words if the tutor fails", async () => {
    const { rerender } = render(<><World subject="egypt" /><SharedVoiceDock /></>);
    await userEvent.type(field(), "Granite walls");
    await userEvent.click(send());
    await waitFor(() => expect(sent).toHaveBeenCalled());
    act(() => useVoice.setState({ text: "" }));
    rerender(<><World subject="egypt" error="The tutor is unavailable." /><SharedVoiceDock /></>);
    expect(field().value).toBe("Granite walls");
    expect(screen.getByRole("alert")).toHaveTextContent("Your words are safe");
  });

  it("offers six languages and Auto in their own names, with an honest status for every layer", async () => {
    render(<><World subject="science" /><SharedVoiceDock /></>);
    await userEvent.click(screen.getByRole("button", { name: /Show conversation/ }));
    const select = screen.getByLabelText("Language");
    expect([...select.querySelectorAll("option")].map((o) => o.textContent)).toEqual(["Auto", "English", "हिन्दी", "Hinglish", "ಕನ್ನಡ", "தமிழ்", "తెలుగు"]);
    await userEvent.selectOptions(select, "ta");
    expect(screen.getByTestId("language-status")).toHaveTextContent(/Tamil: speech input not verified.*lesson facts English only, spoken voice not verified/);
    expect(localStorage.getItem("seekhscape.voice.language.v1")).toBe("ta");
    expect(screen.queryByLabelText("Listen as")).toBeNull();
    await userEvent.selectOptions(select, "hinglish");
    await userEvent.selectOptions(screen.getByLabelText("Listen as"), "en-IN");
    expect(useVoice.getState().hinglishLocale).toBe("en-IN");
    useVoice.getState().setHinglishLocale("hi-IN");
  });

  it("closes the options with Escape and gives focus back", async () => {
    render(<><World subject="science" /><SharedVoiceDock /></>);
    expect(screen.queryByRole("list", { name: /Conversation with Chirag/ })).toBeNull(); // collapsed by default
    await userEvent.click(screen.getByRole("button", { name: /Show conversation/ }));
    expect(screen.getByRole("group", { name: "Conversation and voice options" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: /Show conversation/ })).toHaveFocus();
  });

  it("has exactly one live status, and on the home page renders nothing else while the welcome panel is there", () => {
    const { rerender } = render(<><World subject="science" /><SharedVoiceDock /></>);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    rerender(<SharedVoiceDock />);
    act(() => useHomePanel.getState().setPresent(true));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.getAllByRole("status")).toHaveLength(1);
    rerender(<><World subject="science" /><SharedVoiceDock /></>);
    expect(field()).toBeInTheDocument(); // a world always has its dock
    act(() => useHomePanel.getState().setPresent(false));
  });

  it("reports browser microphone permission errors and keeps typing available", async () => {
    class Denied {
      onerror: ((e: { error: string }) => void) | null = null;
      onend: (() => void) | null = null;
      start() { this.onerror?.({ error: "not-allowed" }); this.onend?.(); }
      stop() { return undefined; }
      abort() { return undefined; }
    }
    vi.stubGlobal("SpeechRecognition", Denied);
    render(<><World subject="science" /><SharedVoiceDock /></>);
    await userEvent.click(screen.getByRole("button", { name: "Talk to Chirag" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/permission was blocked/);
    await userEvent.type(field(), "typed");
    expect(field().value).toBe("typed");
    vi.unstubAllGlobals();
  });

  it("direct API session reports api_not_configured without throwing", async () => {
    apiMock.voiceSession.mockRejectedValue(Object.assign(new Error("not configured"), { code: "VOICE_API_NOT_CONFIGURED" }));
    const states: string[] = [];
    const session = new WisprApiSession({ onState: (s) => states.push(s), onTranscript: () => undefined }, { textBefore: "" });
    await session.start();
    expect(states).toEqual(["connecting", "api_not_configured"]);
  });
});
