/** The tour runner end to end with fake timers: request -> Start pressed -> intro -> guiding -> real arrival -> facts -> continue. */
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({ lesson: vi.fn(() => Promise.reject(new Error("offline"))) }));
vi.mock("../api/client", () => ({ api: apiMock, ApiError: class extends Error {} }));

import { TourRunner } from "../components/exploration/TourRunner";
import { registry } from "../features/conversation/worldActions";
import { playerLive, useExploration } from "../features/exploration/explorationStore";
import { useTour } from "../features/tours/tourStore";
import { useVoice } from "../features/voice/voiceSession";
import { MOHENJO } from "../worlds/MohenjoDaroWorld";

const lastLine = () => useVoice.getState().turns.at(-1)?.text ?? "";

beforeEach(() => {
  vi.useFakeTimers();
  useTour.getState().reset();
  useVoice.setState({ turns: [] });
  registry.world = {};
  useExploration.setState({ mode: "intro" });
  Object.assign(playerLive, { x: 0, y: 0.05, z: 46, yaw: 0 });
});
afterEach(() => vi.useRealTimers());

describe("tour runner", () => {
  it("waits for Start, introduces, guides to the first stop and explains it only on real arrival", () => {
    useTour.getState().request("mohenjo_daro_intro");
    render(<TourRunner def={MOHENJO} />);
    expect(useTour.getState().status).toBe("loading_world"); // the learner has not pressed Start yet
    act(() => useExploration.setState({ mode: "explore" }));
    expect(useTour.getState().status).toBe("introducing");
    expect(lastLine()).toMatch(/^Welcome to Mohenjo-daro/);
    act(() => vi.advanceTimersByTime(1600));
    expect(useTour.getState().status).toBe("guiding_to_stop");
    expect(useTour.getState().target).toMatchObject({ waypointId: "street" });
    act(() => vi.advanceTimersByTime(2000));
    expect(useTour.getState().status).toBe("guiding_to_stop"); // still 16 m away: no explanation
    Object.assign(playerLive, { x: 0.5, z: 31 }); // walked to the main street
    act(() => vi.advanceTimersByTime(400));
    expect(useTour.getState().status).toBe("waiting_for_answer");
    expect(lastLine()).toMatch(/^Main street\. .*grid-like plan.*How do the main street and the lanes meet\?$/);
    act(() => useTour.getState().next());
    expect(useTour.getState().target).toMatchObject({ waypointId: "drain" });
  });

  it("a request naming a place starts the tour at that stop", () => {
    useTour.getState().request("mohenjo_daro_intro", "bath");
    useExploration.setState({ mode: "explore" });
    render(<TourRunner def={MOHENJO} />);
    act(() => vi.advanceTimersByTime(1600));
    expect(useTour.getState().target).toMatchObject({ waypointId: "bath" });
  });

  it("ignores a tour that belongs to another world", () => {
    useTour.getState().request("great_pyramid_interior");
    useExploration.setState({ mode: "explore" });
    render(<TourRunner def={MOHENJO} />);
    act(() => vi.advanceTimersByTime(2000));
    expect(useTour.getState().status).toBe("loading_world");
    expect(useTour.getState().tour).toBeNull();
  });

  it("a one-off 'guide me to' target announces arrival and clears", () => {
    useExploration.setState({ mode: "explore" });
    render(<TourRunner def={MOHENJO} />);
    act(() => useTour.getState().setTarget({ waypointId: "well", label: "Street well", pos: [5.6, 0.05, 2.4] }));
    Object.assign(playerLive, { x: 5, z: 3 });
    act(() => vi.advanceTimersByTime(400));
    expect(lastLine()).toBe("Here is the Street well.");
    expect(useTour.getState().target).toBeNull();
  });
});
