/**
 * Chirag's natural voice: short pieces of text are turned into speech by our own server (which holds the key) and played one
 * after another. The first sentence is requested alone so that Chirag answers quickly; the next piece is fetched while one plays.
 */
import { apiUrl } from "../../api/client";
import type { ReplyLanguage } from "../../api/types";

/** Set from /api/config/public. After repeated failures the browser's voice is used for a while. */
export const natural = { available: false, failures: 0, retryAt: 0 };
export const naturalReady = () => natural.available && Date.now() >= natural.retryAt && typeof Audio !== "undefined";

const MAX = 380;
const FIRST_MS = 9000;

/** Sentences, the first on its own, the others joined into pieces the server accepts. */
export function pieces(text: string): string[] {
  const sentences = (text.match(/[\s\S]+?(?:[.!?।॥]+["'”’)]*(?=\s|$)|$)/g) ?? [text]).map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
  const short: string[] = [];
  for (const s of sentences) {
    let rest = s;
    while (rest.length > MAX) {
      const cut = Math.max(rest.lastIndexOf(", ", MAX), rest.lastIndexOf(" ", MAX));
      const at = cut > 80 ? cut + 1 : MAX;
      short.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) short.push(rest);
  }
  const out: string[] = [];
  for (const s of short) {
    const last = out.at(-1);
    // A very short opening ("Closed.") sounds better together with the next sentence.
    const joinable = last !== undefined && (out.length > 1 || last.length < 25) && last.length + s.length + 1 <= (out.length > 1 ? 280 : 160);
    if (joinable) out[out.length - 1] = `${last} ${s}`;
    else out.push(s);
  }
  return out;
}

const cache = new Map<string, Blob>();

async function fetchAudio(text: string, language: ReplyLanguage, signal: AbortSignal): Promise<Blob> {
  const key = `${language}|${text}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const r = await fetch(apiUrl("/speech"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, language }), signal });
  if (!r.ok || !(r.headers.get("content-type") ?? "").startsWith("audio/")) throw new Error(`speech ${r.status}`);
  const blob = await r.blob();
  cache.set(key, blob);
  if (cache.size > 60) cache.delete(cache.keys().next().value as string);
  return blob;
}

export interface NaturalRun {
  stop: () => void;
}

/** One player for the whole page: browsers that allowed it to play once keep allowing it. */
let player: HTMLAudioElement | null = null;

/** Safari lets a player speak later only if it was started once by a click or key: play 50 ms of silence then. */
export function unlockOnFirstGesture() {
  const unlock = () => {
    removeEventListener("pointerdown", unlock, true);
    removeEventListener("keydown", unlock, true);
    if (player || !natural.available || typeof Audio === "undefined") return;
    const wav = new Uint8Array(44 + 400).fill(128);
    const v = new DataView(wav.buffer);
    const put = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    put(0, "RIFF"); v.setUint32(4, 436, true); put(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); put(36, "data"); v.setUint32(40, 400, true);
    player = new Audio(URL.createObjectURL(new Blob([wav], { type: "audio/wav" })));
    void Promise.resolve(player.play()).catch(() => undefined);
  };
  addEventListener("pointerdown", unlock, true);
  addEventListener("keydown", unlock, true);
}

/** Speaks the pieces. `onFail` gets the words that were not spoken, so the browser's voice can finish the line. */
export function speakNaturally(text: string, language: ReplyLanguage, rate: () => number, on: { start: () => void; end: () => void; fail: (rest: string) => void }): NaturalRun {
  const parts = pieces(text);
  const abort = new AbortController();
  let stopped = false;
  let url: string | null = null;
  const audio = (player ??= new Audio());
  const clean = () => {
    audio.onended = audio.onerror = audio.onplaying = null;
    audio.pause();
    if (url) URL.revokeObjectURL(url);
    url = null;
  };
  const fail = (i: number, provider: boolean) => {
    if (stopped) return;
    stopped = true;
    abort.abort();
    clean();
    if (provider) {
      natural.failures += 1;
      natural.retryAt = Date.now() + Math.min(10 * 60_000, 20_000 * 2 ** (natural.failures - 1));
    }
    on.fail(parts.slice(i).join(" "));
  };
  const loads: (Promise<Blob> | undefined)[] = [];
  const load = (i: number) => {
    const p = (loads[i] ??= fetchAudio(parts[i], language, abort.signal));
    p.catch(() => undefined); // handled when the piece is played
    return p;
  };
  const play = async (i: number) => {
    let blob: Blob;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      blob = await Promise.race([load(i), new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error("slow")), FIRST_MS)))]);
    } catch {
      return fail(i, true);
    } finally {
      clearTimeout(timer);
    }
    if (stopped) return;
    natural.failures = 0;
    if (i + 1 < parts.length) void load(i + 1);
    clean();
    url = URL.createObjectURL(blob);
    audio.src = url;
    audio.playbackRate = rate();
    audio.onplaying = () => !stopped && on.start();
    audio.onerror = () => fail(i, false);
    audio.onended = () => {
      if (stopped) return;
      if (i + 1 < parts.length) return void play(i + 1);
      stopped = true;
      clean();
      on.end();
    };
    try {
      await audio.play();
    } catch {
      fail(i, false); // the browser does not allow sound before the first click
    }
  };
  if (parts.length) void play(0);
  else queueMicrotask(on.end);
  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      abort.abort();
      clean();
    },
  };
}
