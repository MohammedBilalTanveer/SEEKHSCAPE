import { fireEvent, render, screen } from "@testing-library/react";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HeroOverviewVideo, MEDIA } from "../components/home/HeroOverviewVideo";

const mq = (reduce: boolean) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q.includes("reduce"), addEventListener() {}, removeEventListener() {} }));
afterEach(() => vi.unstubAllGlobals());

describe("homepage overview video", () => {
  it("the media files exist and stay small enough for the web", () => {
    for (const f of [MEDIA.mp4, MEDIA.webm, MEDIA.poster]) {
      const p = resolve(__dirname, "../../public", `.${f}`);
      expect(existsSync(p), f).toBe(true);
      expect(statSync(p).size).toBeLessThan(15 * 1024 * 1024);
    }
  });

  it("plays muted, inline and looped with a poster, and has a pause control", () => {
    mq(false);
    render(<HeroOverviewVideo />);
    const v = screen.getByTestId("hero-video") as HTMLVideoElement;
    expect(v.muted).toBe(true);
    expect(v.loop).toBe(true);
    expect(v.hasAttribute("playsinline")).toBe(true);
    expect(v.getAttribute("poster")).toBe(MEDIA.poster);
    expect(v.getAttribute("preload")).toBe("metadata");
    expect(screen.getByRole("button", { name: /background video/ })).toBeInTheDocument();
  });

  it("shows only the poster when the learner prefers reduced motion", () => {
    mq(true);
    const { container } = render(<HeroOverviewVideo />);
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector(`img[src="${MEDIA.poster}"]`)).not.toBeNull();
  });

  it("falls back to the poster if the video fails", () => {
    mq(false);
    const { container } = render(<HeroOverviewVideo />);
    fireEvent.error(screen.getByTestId("hero-video"));
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector(`img[src="${MEDIA.poster}"]`)).not.toBeNull();
  });

  it("shows only the poster when data saver is on", () => {
    mq(false);
    vi.stubGlobal("navigator", { connection: { saveData: true } });
    const { container } = render(<HeroOverviewVideo />);
    expect(container.querySelector("video")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("a small screen downloads and plays nothing until the learner asks", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("max-width"), addEventListener() {}, removeEventListener() {} }));
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    render(<HeroOverviewVideo />);
    vi.advanceTimersByTime(2000);
    expect(screen.getByTestId("hero-video")).toHaveAttribute("preload", "none");
    expect(play).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Play the background video" }));
    expect(play).toHaveBeenCalledTimes(1);
    play.mockRestore();
    vi.useRealTimers();
  });
});
