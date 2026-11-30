/** Conversation pipeline in the browser: one endpoint, validated actions, registered world handlers, offline fallback. */
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIG } from "./fixtures";

const apiMock = vi.hoisted(() => ({ publicConfig: vi.fn(), voiceSession: vi.fn(), conversation: vi.fn(), lesson: vi.fn() }));
vi.mock("../api/client", () => ({ api: apiMock, ApiError: class extends Error {} }));

import type { ConversationResponse } from "../api/types";
import { isAppPath } from "../components/voice/ConversationBridge";
import { SharedVoiceDock } from "../components/voice/SharedVoiceDock";
import { CATALOG, offlineDiscover } from "../features/conversation/catalog";
import { registry } from "../features/conversation/worldActions";
import { useExploration } from "../features/exploration/explorationStore";
import { useTour } from "../features/tours/tourStore";
import { useSpeechStore } from "../features/voice/speech";
import { useVoiceConfig } from "../features/voice/voiceConfig";
import { execute, useVoice, useVoiceSession } from "../features/voice/voiceSession";

const base: ConversationResponse = { message: "", language: "en", input_language: "en", intent: "GENERAL_QA", confidence: 0.9, provider: "rules", provider_status: "not_configured", actions: [], requires_confirmation: false, pending_action: null, options: [], sources: [], grounded: false, note: null };
const reply = (r: Partial<ConversationResponse>) => apiMock.conversation.mockResolvedValueOnce({ ...base, ...r });
const sent = vi.fn();

function World() {
  useVoiceSession({ context: { subjectId: "history", topicId: "india", worldId: "mohenjo-daro", missionId: "indus_plan", currentObjective: "Next: Covered drain" }, question: "What do the drains tell us?", onSubmit: sent, busy: false, reply: null });
  return null;
}
const field = () => screen.getByLabelText("Your answer to Chirag") as HTMLTextAreaElement;
const say = async (text: string) => {
  await userEvent.type(field(), text);
  await userEvent.click(screen.getByRole("button", { name: "Send to Chirag" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  useVoiceConfig.setState({ config: CONFIG, status: "ready" });
  useVoice.setState({ session: null, text: "", turns: [], followUp: null, lastSent: "", language: "en", phase: "idle", pendingAction: null, options: [], answerInstead: null, error: null, dockOpen: false });
  useTour.getState().reset();
  useExploration.setState({ worldId: "mohenjo-daro", waypoints: [{ id: "bath", label: "Great Bath", pos: [-87.5, 6.2, -8], yaw: 270 }], inspectingId: null });
  registry.world = {};
  registry.navigate = vi.fn();
});

describe("conversation pipeline", () => {
  it("opens a world and requests its tour from one spoken request", async () => {
    render(<><World /><SharedVoiceDock /></>);
    reply({ intent: "DISCOVER_TOPIC", message: "Let's explore the inside of the Great Pyramid together.", actions: [{ type: "OPEN_TOPIC", topic_id: "history.egypt.great_pyramid", route: "/history/ancient-egypt?place=interior", tour_id: "great_pyramid_interior", start_tour: true }] });
    await say("Take me inside the Great Pyramid");
    await waitFor(() => expect(registry.navigate).toHaveBeenCalledWith("/history/ancient-egypt?place=interior"));
    expect(useTour.getState().requested).toEqual({ tourId: "great_pyramid_interior", waypointId: null });
    expect(sent).not.toHaveBeenCalled(); // a navigation request is not graded as an answer
    expect(useVoice.getState().turns.at(-1)?.text).toMatch(/Great Pyramid/);
  });

  it("guides to a waypoint of the current world, or jumps only when asked", async () => {
    execute({ type: "NAVIGATE_TO_WAYPOINT", waypoint_id: "bath", mode: "guide" }, "");
    expect(useTour.getState().target?.waypointId).toBe("bath");
    const goTo = vi.spyOn(useExploration.getState(), "goTo");
    execute({ type: "NAVIGATE_TO_WAYPOINT", waypoint_id: "bath", mode: "teleport" }, "");
    expect(goTo).toHaveBeenCalled();
    expect(useTour.getState().jumped).toBe(true);
    execute({ type: "NAVIGATE_TO_WAYPOINT", waypoint_id: "kings", mode: "teleport" }, "");
    expect(useVoice.getState().turns.at(-1)?.text).toMatch(/can't find that place/);
  });

  it("runs only scene controls the world registered", () => {
    const covers = vi.fn(() => "");
    registry.world = { controls: { "mohenjo.drain_covers": covers } };
    execute({ type: "CONTROL_EXPERIMENT", control_id: "mohenjo.drain_covers", value: "lift" }, "");
    expect(covers).toHaveBeenCalledWith("lift", {});
    execute({ type: "CONTROL_EXPERIMENT", control_id: "lab.switch", value: "close" }, "");
    expect(useVoice.getState().turns.at(-1)?.text).toBe("I can't do that here.");
  });

  it("asks before acting on an uncertain match, and 'yes' sends the pending action back for re-validation", async () => {
    render(<><World /><SharedVoiceDock /></>);
    const pending = { type: "OPEN_TOPIC" as const, topic_id: "history.india.mohenjo_daro", start_tour: true };
    reply({ intent: "DISCOVER_TOPIC", message: "Did you mean Mohenjo-daro?", pending_action: pending, requires_confirmation: true });
    await say("take me to mohenjodro");
    await waitFor(() => expect(screen.getByRole("button", { name: "Yes" })).toBeInTheDocument());
    expect(registry.navigate).not.toHaveBeenCalled();
    reply({ intent: "CONFIRM", message: "Let's go.", actions: [{ ...pending, route: "/history/india?site=mohenjo-daro", tour_id: "mohenjo_daro_intro" }] });
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    await waitFor(() => expect(apiMock.conversation).toHaveBeenCalledTimes(2));
    expect(apiMock.conversation.mock.calls[1][0]).toMatchObject({ text: "yes", pending_action: pending });
  });

  it("a question in a mission is answered, and can still be sent as the explanation", async () => {
    render(<><World /><SharedVoiceDock /></>);
    reply({ intent: "GENERAL_QA", message: "From my lessons: covered drains ran along the main streets." });
    await say("why were the drains covered?");
    await waitFor(() => expect(screen.getByRole("button", { name: /Send that as my answer instead/ })).toBeInTheDocument());
    expect(sent).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /Send that as my answer instead/ }));
    expect(sent).toHaveBeenCalledWith("why were the drains covered?", expect.objectContaining({ missionId: "indus_plan" }));
  });

  it("speech, language and tour commands", () => {
    useSpeechStore.setState({ lastSpoken: "hello", slow: false });
    execute({ type: "SPEECH_CONTROL", control: "slower" }, "");
    expect(useSpeechStore.getState().slow).toBe(true);
    execute({ type: "SET_LANGUAGE", language: "hi" }, "");
    expect(useVoice.getState().language).toBe("hi");
    useTour.getState().begin("mohenjo_daro_intro");
    useTour.setState({ status: "waiting_for_answer" });
    execute({ type: "TOUR_CONTROL", control: "next" }, "");
    expect(useTour.getState().index).toBe(1);
    execute({ type: "TOUR_CONTROL", control: "pause" }, "");
    expect(useTour.getState().status).toBe("paused");
    execute({ type: "TOUR_CONTROL", control: "resume" }, "");
    expect(useTour.getState().status).toBe("guiding_to_stop");
    execute({ type: "TOUR_CONTROL", control: "free_explore" }, "");
    expect(useTour.getState().status).toBe("free_explore");
    expect(useTour.getState().target).toBeNull();
  });

  it("works without the server: explicit destinations from the bundled catalogue, otherwise the world's tutor", async () => {
    apiMock.conversation.mockRejectedValue(new Error("offline"));
    render(<><World /><SharedVoiceDock /></>);
    await say("Take me inside the Great Pyramid");
    await waitFor(() => expect(registry.navigate).toHaveBeenCalledWith("/history/ancient-egypt?place=interior"));
    await say("The drains carried dirty water away");
    await waitFor(() => expect(sent).toHaveBeenCalledWith("The drains carried dirty water away", expect.anything()));
  });

  it("the offline resolver only acts on explicit requests for available topics", () => {
    expect(offlineDiscover("I want to learn about Mohenjo-daro")?.id).toBe("history.india.mohenjo_daro");
    expect(offlineDiscover("Mohenjo-daro had drains")).toBeNull();
    expect(offlineDiscover("show me magnetism")).toBeNull(); // coming soon
    expect(CATALOG.topics.every((t) => t.route.startsWith("/") && !t.route.includes("://"))).toBe(true);
  });

  it("outside a world, the floating button opens the same dock", async () => {
    render(<SharedVoiceDock />);
    await userEvent.click(screen.getByRole("button", { name: "Talk to Chirag" }));
    expect(field()).toBeInTheDocument();
    reply({ intent: "GENERAL_QA", message: "From my lessons: Chloroplasts carry out photosynthesis." });
    await say("What is photosynthesis?");
    await waitFor(() => expect(screen.getAllByText(/Chloroplasts/).length).toBeGreaterThan(0));
    act(() => undefined);
  });
});

describe("cancelling and leaving", () => {
  it("cancel aborts the request, puts the words back and ignores a late answer", async () => {
    let answer!: (r: ConversationResponse) => void;
    apiMock.conversation.mockImplementationOnce(() => new Promise((r) => (answer = r)));
    render(<><World /><SharedVoiceDock /></>);
    await say("What is a drain?");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect((apiMock.conversation.mock.calls[0][1] as AbortSignal).aborted).toBe(true);
    expect(field().value).toBe("What is a drain?");
    await act(async () => answer({ ...base, message: "Too late" }));
    expect(useVoice.getState().turns.some((t) => t.text === "Too late")).toBe(false);
  });

  it("an answer about the old world never arrives in the new one", async () => {
    let answer!: (r: ConversationResponse) => void;
    apiMock.conversation.mockImplementationOnce(() => new Promise((r) => (answer = r)));
    const { rerender } = render(<><World /><SharedVoiceDock /></>);
    await say("Tell me more");
    rerender(<SharedVoiceDock />);
    await act(async () => answer({ ...base, message: "Old world", actions: [{ type: "OPEN_TOPIC", topic_id: "history.egypt.giza" }] }));
    expect(useVoice.getState().turns.some((t) => t.text === "Old world")).toBe(false);
  });
});

describe("addresses in replies", () => {
  it("follows only catalogue places, never a route in the reply", () => {
    const go = vi.fn();
    registry.navigate = go;
    execute({ type: "OPEN_TOPIC", topic_id: "history.atlantis", route: "/science" }, "x");
    expect(go).not.toHaveBeenCalled();
    execute({ type: "OPEN_TOPIC", topic_id: "history.egypt.giza", route: "//evil.example" }, "x");
    expect(go.mock.calls[0][0]).toMatch(/^\/history\//);
  });

  it("recognises addresses outside the app", () => {
    expect(["/science", "/history/india?site=sanchi"].every(isAppPath)).toBe(true);
    expect(["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", ""].some(isAppPath)).toBe(false);
  });
});
