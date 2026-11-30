import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WakeUpCard } from "../components/platform/WakeUpCard";

const ok = { ok: true, status: 200 };
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const answerAfter = (ms: number) => vi.stubGlobal("fetch", vi.fn(() => new Promise((r) => setTimeout(() => r(ok), ms))));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("wake-up card", () => {
  it("never appears, and asks nothing, when the site has its own server", async () => {
    answerAfter(60000);
    render(<WakeUpCard remote={false} />);
    await wait(10000);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not flash when the server is awake", async () => {
    answerAfter(800);
    render(<WakeUpCard remote />);
    await wait(10000);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("appears while the server wakes up and goes away by itself", async () => {
    answerAfter(30000);
    render(<WakeUpCard remote />);
    await wait(2600);
    expect(screen.getByRole("dialog", { name: /Waking up Chirag/ })).toBeInTheDocument();
    await wait(20000);
    expect(Number(screen.getByRole("progressbar").getAttribute("aria-valuenow"))).toBeGreaterThan(20);
    await wait(8000);
    expect(screen.getByRole("dialog", { name: "Chirag is ready!" })).toBeInTheDocument();
    await wait(1500);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps trying after errors, never reaches 100 by itself, and says when it is slow", async () => {
    let n = 0;
    vi.stubGlobal("fetch", vi.fn(() => (++n < 40 ? Promise.reject(new Error("down")) : Promise.resolve(ok))));
    render(<WakeUpCard remote />);
    await wait(2600);
    await wait(78000);
    expect(screen.getByText(/longer than usual/)).toBeInTheDocument();
    expect(Number(screen.getByRole("progressbar").getAttribute("aria-valuenow"))).toBeLessThan(100);
    await wait(50000);
    await wait(1500);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("can be left with the button or Escape, and does not come back", async () => {
    for (const leave of [() => fireEvent.click(screen.getByRole("button", { name: "Continue without waiting" })), () => fireEvent.keyDown(window, { key: "Escape" })]) {
      answerAfter(30000);
      const { unmount } = render(<WakeUpCard remote />);
      await wait(3000);
      expect(screen.getByRole("button", { name: "Continue without waiting" })).toHaveFocus();
      leave();
      await wait(60000);
      expect(screen.queryByRole("dialog")).toBeNull();
      unmount();
    }
  });
});
