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

import { useExperimentStore } from "../store/experimentStore";

const store = () => useExperimentStore.getState();

beforeEach(async () => {
  vi.clearAllMocks();
  apiMock.publicConfig.mockResolvedValue(CONFIG);
  apiMock.missions.mockResolvedValue(MISSIONS);
  apiMock.progress.mockResolvedValue({ anonymous_client_id: "x", missions: [] });
  apiMock.createAttempt.mockResolvedValue({ attempt_id: "att-1", mission_id: "electricity_01", started_at: "" });
  apiMock.completeAttempt.mockResolvedValue({ completed: true });
  await store().loadInitial();
  store().startMission("electricity_01");
  store().beginExperiment();
  await Promise.resolve();
});

function buildLoop() {
  store().clickTerminal("battery.pos");
  store().clickTerminal("switch.a");
  store().connect("switch.b", "bulb.a");
  store().connect("bulb.b", "battery.neg");
}

describe("experiment store", () => {
  it("creates wires via terminal clicks and updates derived circuit state", () => {
    store().clickTerminal("battery.pos");
    expect(store().pendingTerminal).toBe("battery.pos");
    store().clickTerminal("switch.a");
    expect(store().wires).toHaveLength(1);
    expect(store().pendingTerminal).toBeNull();
    expect(store().circuit.status).toBe("incomplete");
  });

  it("deleting a wire turns the bulb off again", () => {
    buildLoop();
    store().toggleSwitch();
    expect(store().circuit.bulbOn).toBe(true);
    store().deleteWire(store().wires[0].id);
    expect(store().circuit.bulbOn).toBe(false);
  });

  it("switch toggles the bulb immediately", () => {
    buildLoop();
    expect(store().circuit.status).toBe("switch_open");
    store().toggleSwitch();
    expect(store().circuit.bulbOn).toBe(true);
    store().toggleSwitch();
    expect(store().circuit.bulbOn).toBe(false);
  });

  it("rejects duplicate wires with a notice", () => {
    store().connect("battery.pos", "switch.a");
    expect(store().connect("switch.a", "battery.pos")).toBe(false);
    expect(store().notice).toMatch(/already connected/);
  });

  it("does not complete the mission when the circuit is not successful", async () => {
    apiMock.tutorFeedback.mockResolvedValue(feedback("understood"));
    store().connect("battery.pos", "bulb.a");
    store().setExplanation("A complete path lets current flow through the bulb.");
    await store().submitExplanation();
    expect(store().phase).toBe("experiment");
    expect(apiMock.completeAttempt).not.toHaveBeenCalled();
  });

  it("completes the mission only after circuit success and an explanation", async () => {
    apiMock.tutorFeedback.mockResolvedValue(feedback("developing"));
    buildLoop();
    store().toggleSwitch();
    expect(store().experimentSolved).toBe(true);
    store().setExplanation("Current flows round the loop.");
    await store().submitExplanation();
    expect(store().phase).toBe("complete");
    expect(store().completion?.saved).toBe(true);
    expect(apiMock.completeAttempt).toHaveBeenCalledWith("att-1", expect.objectContaining({ circuit: expect.objectContaining({ switch_on: true }) }));
  });

  it("a misconception lets the student retry; finishing anyway is an explicit choice", async () => {
    apiMock.tutorFeedback.mockResolvedValue(feedback("not_yet"));
    buildLoop();
    store().toggleSwitch();
    store().setExplanation("The bulb uses up the current.");
    await store().submitExplanation();
    expect(store().phase).toBe("experiment");
    await store().finishMission(true);
    expect(store().phase).toBe("complete");
    expect(store().completion?.understanding).toBe("not_yet");
  });

  it("explain mission requires an 'understood' explanation", async () => {
    store().startMission("electricity_03");
    apiMock.tutorFeedback.mockResolvedValue(feedback("developing"));
    store().setExplanation("Current flows round the loop.");
    await store().submitExplanation();
    expect(store().phase).not.toBe("complete");
    apiMock.tutorFeedback.mockResolvedValue(feedback("understood"));
    await store().submitExplanation();
    expect(store().phase).toBe("complete");
  });

  it("keeps the explanation and circuit when the tutor fails", async () => {
    apiMock.tutorFeedback.mockRejectedValue(new Error("down"));
    buildLoop();
    store().setExplanation("my words");
    await store().submitExplanation();
    expect(store().tutorStatus).toBe("error");
    expect(store().explanation).toBe("my words");
    expect(store().wires).toHaveLength(3);
  });
});
