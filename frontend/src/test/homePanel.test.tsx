import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PlatformHome from "../pages/PlatformHome";
import { EXAMPLES } from "../components/home/HomeSections";
import { HOME_LANGUAGES } from "../components/home/languages";
import { topicById } from "../features/conversation/catalog";
import { useHomePanel } from "../features/voice/homePanel";
import type { VoiceControls } from "../features/voice/voiceControls";
import { useVoice } from "../features/voice/voiceSession";

const fake = vi.hoisted(() => ({ c: {} as VoiceControls }));
vi.mock("../features/voice/voiceControls", () => ({ useVoiceControls: () => fake.c }));

const controls = (over: Partial<VoiceControls> = {}) => {
  fake.c = {
    lifecycle: "idle", status: "Ready", micSupported: true, handsFree: false, heard: "", error: null,
    talk: vi.fn(), stopListening: vi.fn(), setHandsFree: vi.fn(), submitText: vi.fn(), cancel: vi.fn(), ...over,
  };
};
const home = () => render(<MemoryRouter><PlatformHome /></MemoryRouter>);
const panel = () => screen.getByRole("region", { name: "Voice dock: welcome from Chirag" });
const inPanel = (name: string | RegExp) => within(panel()).getByRole("button", { name });
const scrollTo = (y: number) => {
  Object.defineProperty(window, "scrollY", { value: y, configurable: true });
  act(() => void window.dispatchEvent(new Event("scroll")));
};

beforeEach(() => {
  sessionStorage.clear();
  Object.defineProperty(window, "scrollY", { value: 0, configurable: true });
  useVoice.setState({ turns: [], options: [], pendingAction: null, language: "en", phase: "idle", text: "" });
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  controls();
});

describe("Chirag's welcome panel", () => {
  it("greets by itself, without recording, speaking, submitting or taking focus", () => {
    const speak = vi.fn();
    vi.stubGlobal("speechSynthesis", { speak, cancel: vi.fn(), getVoices: () => [] });
    home();
    expect(panel()).toHaveTextContent("Hi! I'm Chirag. What would you like to learn today?");
    expect(panel()).toHaveTextContent("The microphone starts only when you press Talk.");
    expect(fake.c.talk).not.toHaveBeenCalled();
    expect(fake.c.submitText).not.toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
    expect(document.body).toHaveFocus();
    vi.unstubAllGlobals();
  });

  it("tells the shared dock it is here, and that it left", () => {
    const { unmount } = home();
    expect(useHomePanel.getState().present).toBe(true);
    unmount();
    expect(useHomePanel.getState().present).toBe(false);
  });

  it("Talk starts one turn and keeps the box at hand; the hero button does the same", async () => {
    home();
    await userEvent.click(inPanel("Talk to Chirag"));
    expect(fake.c.talk).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Your answer to Chirag")).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Start talking to Chirag" })[0]);
    expect(fake.c.talk).toHaveBeenCalledTimes(2);
    expect(inPanel("Talk to Chirag")).toHaveFocus();
  });

  it("without speech recognition, Talk opens the typing box", async () => {
    controls({ micSupported: false });
    home();
    await userEvent.click(inPanel("Talk to Chirag"));
    expect(fake.c.talk).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Your answer to Chirag")).toHaveFocus();
  });

  it("Type instead submits the trimmed text and empties the box", async () => {
    home();
    await userEvent.click(inPanel("Type instead"));
    const box = screen.getByLabelText("Your answer to Chirag");
    expect(box).toHaveFocus();
    expect(inPanel("Send to Chirag")).toBeDisabled();
    await userEvent.type(box, "  What is a closed circuit? {Enter}");
    expect(fake.c.submitText).toHaveBeenCalledWith("What is a closed circuit?");
    expect(box).toHaveValue("");
  });

  it("Ancient Egypt is asked for directly; a subject with several worlds shows its choices", async () => {
    home();
    await userEvent.click(inPanel("Ancient Egypt"));
    expect(fake.c.submitText).toHaveBeenLastCalledWith("I want to learn about ancient Egypt");
    for (const [chip, choice, topic] of [
      ["Science", "Circuit Workshop", "science.circuit_workshop"],
      ["Indian History", "Dholavira", "history.india.dholavira"],
      ["Geography", "Monsoon on the Western Ghats", "geography.monsoon"],
    ]) {
      await userEvent.click(inPanel(chip));
      expect(topicById(topic)?.title).toBe(choice);
      const group = within(panel()).getByRole("group", { name: "Which one shall we open?" });
      expect(within(group).queryByText(/Breadboard|Optics|Later periods/)).toBeNull();
      await userEvent.click(within(group).getByRole("button", { name: choice }));
      expect(fake.c.submitText).toHaveBeenLastCalledWith(`Take me to ${choice}`);
    }
  });

  it("Escape collapses, focus goes to the pill, and the choice is remembered for this visit", async () => {
    const { unmount } = home();
    await userEvent.click(inPanel("Type instead"));
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("button", { name: /^Ask Chirag/ })).toHaveFocus();
    unmount();
    home();
    await userEvent.click(screen.getByRole("button", { name: /^Ask Chirag/ }));
    expect(panel()).toHaveFocus();
  });

  it("Escape returns focus to the control that opened the panel", async () => {
    home();
    const cta = screen.getAllByRole("button", { name: "Start talking to Chirag" })[0];
    await userEvent.click(cta);
    await userEvent.keyboard("{Escape}");
    expect(cta).toHaveFocus();
  });

  it("hiding the panel stops listening", async () => {
    controls({ lifecycle: "listening", status: "Listening... speak now", heard: "take me" });
    home();
    expect(panel()).toHaveTextContent("Heard: take me");
    await userEvent.click(inPanel("Hide Chirag"));
    expect(fake.c.cancel).toHaveBeenCalledTimes(1);
    expect(fake.c.stopListening).not.toHaveBeenCalled(); // that would send the half sentence
  });

  it("becomes a pill further down the page, unless it was opened there", async () => {
    home();
    scrollTo(2000);
    expect(screen.queryByRole("region", { name: /^Voice dock/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /^Ask Chirag/ }));
    scrollTo(2400);
    expect(panel()).toBeInTheDocument();
  });

  it("shows options and a yes/no confirmation, but no yes/no for a missing part", async () => {
    useVoice.setState({ options: [{ topic_id: "a", title: "Sanchi stupa" }], pendingAction: { type: "OPEN_TOPIC", topic_id: "history.india.sanchi" } });
    home();
    await userEvent.click(inPanel("Sanchi stupa"));
    expect(fake.c.submitText).toHaveBeenLastCalledWith("Take me to Sanchi stupa");
    await userEvent.click(inPanel("Yes"));
    expect(fake.c.submitText).toHaveBeenLastCalledWith("yes");
    await userEvent.click(inPanel("No"));
    expect(fake.c.submitText).toHaveBeenLastCalledWith("no");
    act(() => useVoice.setState({ options: [], pendingAction: { type: "CONTROL_EXPERIMENT", control_id: "connect", missing: "to" } }));
    expect(within(panel()).queryByRole("button", { name: "Yes" })).toBeNull();
    await userEvent.click(inPanel("Cancel"));
    expect(fake.c.submitText).toHaveBeenLastCalledWith("cancel");
  });

  it("uncertain words come back editable, with Try again", async () => {
    useVoice.setState({ text: "take me to sanchi" });
    controls({ lifecycle: "reviewing", status: "Review, then send" });
    home();
    expect(screen.getByLabelText("Your answer to Chirag")).toHaveValue("take me to sanchi");
    await userEvent.click(inPanel("Try again"));
    expect(fake.c.talk).toHaveBeenCalledTimes(1);
  });

  it("shows errors, what Chirag said, and a Stop while busy", async () => {
    useVoice.setState({ turns: [{ id: 1, who: "you", text: "hello", world: "" }, { id: 2, who: "chirag", text: "Let's go to Sanchi.", world: "" }] });
    controls({ lifecycle: "thinking", status: "Thinking", error: "I can't reach the server." });
    home();
    expect(within(panel()).getByRole("alert")).toHaveTextContent("I can't reach the server.");
    expect(panel()).toHaveTextContent("Let's go to Sanchi.");
    await userEvent.click(inPanel("Stop"));
    expect(fake.c.cancel).toHaveBeenCalledTimes(1);
    expect(inPanel("Science")).toBeDisabled();
  });

  it("lists six languages and Auto-detect, all but English labelled, and changes the learner's language", async () => {
    home();
    const select = within(panel()).getByLabelText("Language");
    const names = within(select).getAllByRole("option").map((o) => o.textContent ?? "");
    expect(names).toHaveLength(7);
    for (const l of ["English", "Hindi", "Hinglish", "Kannada", "Tamil", "Telugu", "Auto-detect"]) expect(names.some((n) => n.startsWith(l))).toBe(true);
    for (const n of names.filter((x) => x !== "English")) expect(n).toMatch(/beta|not checked/);
    await userEvent.selectOptions(select, "ta");
    expect(useVoice.getState().language).toBe("ta");
  });

  it("hands-free is always visible while on and can be turned off", async () => {
    controls({ handsFree: true });
    home();
    await userEvent.click(inPanel("Turn off"));
    expect(fake.c.setHandsFree).toHaveBeenCalledWith(false);
  });

  it("while Chirag speaks, the learner can stop him or talk over him", async () => {
    controls({ lifecycle: "speaking", status: "Chirag is speaking" });
    home();
    await userEvent.click(inPanel("Stop"));
    expect(fake.c.cancel).toHaveBeenCalledTimes(1);
    await userEvent.click(inPanel("Talk to Chirag"));
    expect(fake.c.talk).toHaveBeenCalledTimes(1);
  });

  it("every example prompt is sent to the one conversation", () => {
    home();
    for (const e of EXAMPLES) {
      fireEvent.click(screen.getByRole("button", { name: new RegExp(e.say.replace("?", "\\?")) }));
      expect(fake.c.submitText).toHaveBeenLastCalledWith(e.say);
    }
  });
});

describe("home page claims and weight", () => {
  it("claims nothing as tested outside English, and no microphone or spoken voice as tested at all", () => {
    for (const l of HOME_LANGUAGES) {
      expect(l.status[1]).not.toBe("tested");
      expect(l.status[5]).not.toBe("tested");
      if (l.id !== "en") expect(l.status).not.toContain("tested");
    }
    expect(HOME_LANGUAGES.map((l) => l.id)).toEqual(["en", "hi", "hinglish", "kn", "ta", "te"]);
  });

  it("headings never skip a level and every in-page link has a target", () => {
    const { container } = home();
    let prev = 0;
    for (const h of container.querySelectorAll("h1,h2,h3,h4")) {
      const n = Number(h.tagName[1]);
      expect(n - prev, h.textContent ?? "").toBeLessThanOrEqual(1);
      prev = n;
    }
    for (const a of container.querySelectorAll<HTMLAnchorElement>('a[href*="#"]')) expect(container.querySelector(`[id="${a.getAttribute("href")!.split("#")[1]}"]`), a.href).not.toBeNull();
  });

  it("nothing the home page imports reaches the 3D engine, and the home files have no microphone or speech code", () => {
    const seen = new Set<string>();
    const visit = (file: string) => {
      if (seen.has(file)) return;
      seen.add(file);
      for (const m of readFileSync(file, "utf8").replace(/import type [^;]+;/g, "").matchAll(/(?:from\s+|import\s+|import\()["']([^"']+)["']/g)) {
        expect(m[1], file).not.toMatch(/^three|^@react-three/);
        if (!m[1].startsWith(".")) continue;
        const base = resolve(dirname(file), m[1]);
        const hit = [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((f) => existsSync(f));
        if (hit) visit(hit);
      }
    };
    visit(resolve(__dirname, "../pages/PlatformHome.tsx"));
    expect(seen.size).toBeGreaterThan(15);
    for (const f of [...seen].filter((x) => /components[\\/]home|PlatformHome/.test(x))) expect(readFileSync(f, "utf8"), f).not.toMatch(/getUserMedia|SpeechRecognition|useBrowserSpeech|\bspeak\(/);
  });
});
