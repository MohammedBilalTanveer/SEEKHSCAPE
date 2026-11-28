import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CONFIG, MISSIONS, feedback } from "./fixtures";

const apiMock = vi.hoisted(() => ({
  publicConfig: vi.fn(),
  missions: vi.fn(),
  progress: vi.fn(),
  createAttempt: vi.fn(),
  completeAttempt: vi.fn(),
  tutorFeedback: vi.fn(),
  voiceSession: vi.fn(),
}));
vi.mock("../api/client", () => ({ api: apiMock, ApiError: class extends Error {} }));

import { ExplanationInput } from "../components/voice/ExplanationInput";
import { WisprApiSession } from "../features/voice/wisprApiClient";
import { useExperimentStore } from "../store/experimentStore";

beforeEach(async () => {
  vi.clearAllMocks();
  apiMock.publicConfig.mockResolvedValue(CONFIG);
  apiMock.missions.mockResolvedValue(MISSIONS);
  apiMock.progress.mockResolvedValue({ anonymous_client_id: "x", missions: [] });
  apiMock.createAttempt.mockRejectedValue(new Error("offline"));
  apiMock.tutorFeedback.mockResolvedValue(feedback("developing"));
  await useExperimentStore.getState().loadInitial();
  useExperimentStore.getState().startMission("electricity_01");
});

describe("ExplanationInput", () => {
  it("shows desktop Wispr instructions with the configured shortcut and no detection claim", () => {
    render(<ExplanationInput />);
    expect(screen.getByText(/use Wispr Flow on this computer/i)).toBeInTheDocument();
    expect(screen.getByText("Caps Lock")).toBeInTheDocument();
    expect(screen.queryByText(/detected|connected/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Direct Wispr API voice: not configured/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Speak \(Wispr API\)/ })).not.toBeInTheDocument();
  });

  it("submits typed text to the tutor", async () => {
    render(<ExplanationInput />);
    const field = screen.getByLabelText("Explain your thinking");
    await userEvent.type(field, "The loop is complete");
    await userEvent.click(screen.getByRole("button", { name: /Submit explanation/ }));
    await waitFor(() => expect(apiMock.tutorFeedback).toHaveBeenCalled());
    expect(apiMock.tutorFeedback.mock.calls[0][0].student_explanation).toBe("The loop is complete");
  });

  it("accepts text inserted in one input event (desktop dictation) and keeps it editable", async () => {
    render(<ExplanationInput />);
    const field = screen.getByLabelText("Explain your thinking") as HTMLTextAreaElement;
    await userEvent.click(field);
    expect(screen.getByText(/hold your shortcut and speak now/)).toBeInTheDocument();
    fireEvent.change(field, { target: { value: "The bulb glows because the circuit is a complete closed path." } });
    expect(field.value).toMatch(/complete closed path/);
    expect(screen.getByText(/New text added. Review and edit/)).toBeInTheDocument();
    await userEvent.type(field, " Edited.");
    await userEvent.click(screen.getByRole("button", { name: /Submit explanation/ }));
    await waitFor(() => expect(apiMock.tutorFeedback).toHaveBeenCalled());
    expect(apiMock.tutorFeedback.mock.calls[0][0].student_explanation).toMatch(/closed path\. Edited\.$/);
  });

  it("direct API session reports api_not_configured without throwing", async () => {
    apiMock.voiceSession.mockRejectedValue(Object.assign(new Error("not configured"), { code: "VOICE_API_NOT_CONFIGURED" }));
    const states: string[] = [];
    const session = new WisprApiSession({ onState: (s) => states.push(s), onTranscript: () => undefined }, { textBefore: "" });
    await session.start();
    expect(states).toEqual(["connecting", "api_not_configured"]);
  });
});
