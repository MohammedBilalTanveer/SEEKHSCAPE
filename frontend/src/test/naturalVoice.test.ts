import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { natural, pieces } from "../features/voice/naturalVoice";
import { hasVoiceFor, speak, speechBusy, stopSpeaking, ttsSupported, useSpeechStore } from "../features/voice/speech";
import { fakeSpeech } from "./voiceFake";

class FakeAudio {
  static all: FakeAudio[] = [];
  src = "";
  playbackRate = 1;
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  played: string[] = [];
  refuse = false;
  constructor() {
    FakeAudio.all.push(this);
  }
  pause = vi.fn();
  play = async () => {
    if (FakeAudio.refuseAll) throw new Error("NotAllowedError");
    this.played.push(this.src);
    this.onplaying?.();
  };
  static refuseAll = false;
}
const asked: { text: string; language: string }[] = [];
let status = 200;
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
let n = 0;
vi.stubGlobal("Audio", FakeAudio);
const audio = () => FakeAudio.all[0];

beforeEach(() => {
  Object.assign(natural, { available: true, failures: 0, retryAt: 0 });
  asked.length = 0;
  status = 200;
  FakeAudio.refuseAll = false;
  useSpeechStore.setState({ muted: false, slow: false, speaking: false });
  vi.stubGlobal("fetch", vi.fn(async (_u: string, o: { body: string }) => {
    asked.push(JSON.parse(o.body));
    return { ok: status === 200, status, headers: new Headers({ "content-type": "audio/mpeg" }), blob: async () => new Blob(["x"]) };
  }));
  URL.createObjectURL = () => `blob:${++n}`;
  URL.revokeObjectURL = () => undefined;
});
afterEach(() => stopSpeaking());

describe("pieces", () => {
  it("sends the first sentence alone, keeps decimals together, and respects the server's limit", () => {
    expect(pieces("Welcome to the ancient city of Sanchi. Look at the gate. It is tall.")).toEqual(["Welcome to the ancient city of Sanchi.", "Look at the gate. It is tall."]);
    expect(pieces("One full swing takes 1.79 seconds at 0.80 m.")).toEqual(["One full swing takes 1.79 seconds at 0.80 m."]);
    expect(pieces("नमस्ते, मैं आपका साथी चिराग हूँ। आज क्या सीखेंगे?")).toHaveLength(2);
    const long = pieces("word ".repeat(400));
    expect(long.every((p) => p.length <= 400)).toBe(true);
    expect(long.join(" ").split(" ")).toHaveLength(400);
    expect(pieces(" ... ")).toEqual([]);
  });
});

describe("natural voice", () => {
  it("plays the pieces in order, in the language of the words, and reports speaking", async () => {
    const { spoken } = fakeSpeech(["en-IN"]);
    speak("This is the first sentence here. And this is the second one.");
    expect(speechBusy()).toBe(true); // loading counts: the microphone must not listen to what is about to be said
    await flush();
    expect(asked.map((a) => a.text)).toEqual(["This is the first sentence here.", "And this is the second one."]);
    expect(useSpeechStore.getState().speaking).toBe(true);
    audio().onended!();
    await flush();
    audio().onended!();
    expect(useSpeechStore.getState().speaking).toBe(false);
    expect(speechBusy()).toBe(false);
    expect(spoken).toHaveLength(0);
    speak("\u0bb5\u0ba3\u0b95\u0bcd\u0b95\u0bae\u0bcd", { lang: "en" });
    await flush();
    expect(asked.at(-1)!.language).toBe("ta");
  });

  it("a new line stops the old one and late audio of the old one never plays", async () => {
    speak("The old line that should stop.");
    speak("The new line that should play.");
    const before = audio()?.played.length ?? 0;
    await flush();
    expect(audio().played.length).toBe(before + 1);
    stopSpeaking();
    expect(speechBusy()).toBe(false);
  });

  it("falls back to the browser's voice when the server cannot speak, and waits before asking again", async () => {
    const { spoken } = fakeSpeech(["en-IN"]);
    status = 503;
    speak("A line nobody asked for before today.");
    await flush();
    expect(spoken.map((u) => u.text)).toEqual(["A line nobody asked for before today."]);
    expect(spoken[0].pitch).toBe(1);
    const calls = asked.length;
    speak("Another brand new line for this.");
    await flush();
    expect(asked.length).toBe(calls);
  });

  it("falls back when the browser refuses to play sound, without blaming the server", async () => {
    const { spoken } = fakeSpeech(["en-IN"]);
    FakeAudio.refuseAll = true;
    speak("Sound is not allowed before a click.");
    await flush();
    expect(spoken).toHaveLength(1);
    expect(natural.retryAt).toBe(0);
  });

  it("muted: nothing is requested", async () => {
    useSpeechStore.setState({ muted: true });
    speak("Nobody should hear this line.");
    await flush();
    expect(asked).toHaveLength(0);
  });

  it("no installed voice is needed for Indian languages", () => {
    fakeSpeech(["en-US"]);
    expect(hasVoiceFor("te")).toBe(true);
    expect(ttsSupported()).toBe(true);
    natural.available = false;
    expect(hasVoiceFor("te")).toBe(false);
  });
});

describe("browser voice", () => {
  it("prefers lifelike voices and reads sentence by sentence", () => {
    natural.available = false;
    const spoken: { voice: { name: string }; text: string; onend: () => void }[] = [];
    const list = [{ lang: "en-IN", name: "Microsoft Heera" }, { lang: "en-GB", name: "Google UK English Female" }, { lang: "en-IN", name: "Microsoft Neerja Online (Natural)" }];
    vi.stubGlobal("speechSynthesis", { speak: (u: never) => spoken.push(u), cancel: () => undefined, getVoices: () => list });
    speak("This is the first sentence here. And this is the second one.");
    expect(spoken[0].voice.name).toMatch(/Neerja/);
    expect(spoken[0].text).toBe("This is the first sentence here.");
    spoken[0].onend();
    expect(spoken[1].text).toBe("And this is the second one.");
    list.pop();
    speak("Only old and Google voices are left now.");
    expect(spoken.at(-1)!.voice.name).toMatch(/Google/);
  });
});
