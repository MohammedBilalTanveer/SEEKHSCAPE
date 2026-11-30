/**
 * The single microphone of the product. The home page's welcome panel and the world dock both drive this one
 * recogniser (through useVoiceControls), so two microphones can never be open at once.
 *
 * - It starts from a click or key press, or, when the learner has switched hands-free on, after Chirag has finished.
 * - A turn ends after a short silence. A final, confident transcript is sent by itself; anything uncertain is shown
 *   for review first. Audio is never stored and never reaches this site's server.
 * - It never listens while Chirag speaks, and never while the page is hidden.
 */
import { browserSpeechCtor, ERROR_TEXT, OTHER_ERROR_TEXT, UNSUPPORTED_TEXT, type Recognition } from "./browserSpeech";
import { localeOf } from "./languages";
import { speechBusy, speechGate, stopSpeaking, useSpeechStore } from "./speech";
import { MIC_STATES, RESTING } from "./voiceMachine";
import { micHooks, newUtteranceId, useVoice } from "./voiceSession";

export const MIN_CONFIDENCE = 0.55;
/** Silence after a finished phrase that ends the turn (people pause while explaining). */
export const END_SILENCE_MS = 1100;
/** Silence after unfinished words: the recogniser is asked to finish. */
const INTERIM_SILENCE_MS = 2500;
const NO_SPEECH_MS = 10000;
const MAX_TURN_MS = 60000;
export const RESUME_DELAY_MS = 600;
const MAX_SILENT_TURNS = 2;

interface Turn {
  id: string;
  rec: Recognition;
  /** Text that was already in the box: the spoken words are added to it and reviewed. */
  draft: string;
  final: string;
  interim: string;
  confidence: number | null;
  error: string | null;
  /** The words may only be reviewed, not sent (the page was hidden, the connection broke). */
  reviewOnly: boolean;
  stopping: boolean;
  timers: Partial<Record<"silence" | "nospeech" | "max" | "stop", ReturnType<typeof setTimeout>>>;
}

let turn: Turn | null = null;
/** The optional Wispr API recording, which owns the microphone while it runs. */
let external: { cancel: () => void } | null = null;
let silentTurns = 0;
let resumeTimer: ReturnType<typeof setTimeout> | null = null;

const voice = () => useVoice.getState();
const clearTimers = (t: Turn) => Object.values(t.timers).forEach((x) => clearTimeout(x));
const heardOf = (t: Turn) => `${t.final} ${t.interim}`.replace(/\s+/g, " ").trim();

export const micSupported = () => browserSpeechCtor() !== null;
export const micActive = () => turn !== null || external !== null;

/** Start one spoken turn. Call only from a click or key press. */
export function talk() {
  silentTurns = 0;
  begin();
}

function begin() {
  const Ctor = browserSpeechCtor();
  if (!Ctor) return voice().fail(UNSUPPORTED_TEXT, "mic");
  if (micActive() || voice().session?.busy) return;
  if (document.visibilityState === "hidden") return;
  stopSpeaking(); // barge-in: Chirag never talks over the learner
  voice().abandonTurn(); // a reply to an earlier turn is no longer wanted
  const s = voice();
  // Words from the microphone that were waiting for review are replaced; a typed draft is kept and added to.
  const draft = s.inputMethod === "browser_speech" ? "" : s.text.trim();
  useVoice.setState({ heard: "", error: null, micError: null, notice: null, review: false, text: draft });
  if (!s.go("requesting_permission")) return;
  const rec = new Ctor();
  const t: Turn = { id: newUtteranceId(), rec, draft, final: "", interim: "", confidence: null, error: null, reviewOnly: false, stopping: false, timers: {} };
  turn = t;
  rec.lang = localeOf(s.language, s.hinglishLocale);
  rec.continuous = true;
  rec.interimResults = true;
  rec.onstart = () => turn === t && voice().go("listening");
  rec.onresult = (e) => {
    if (turn !== t) return;
    if (voice().phase === "requesting_permission") voice().go("listening");
    // Rebuild from the whole list: some mobile browsers repeat finished results.
    let final = "";
    let interim = "";
    let confidence: number | null = null;
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      if (!r.isFinal) interim += ` ${r[0].transcript}`;
      else {
        final += ` ${r[0].transcript}`;
        // Browsers that cannot say report 0, which is not a confidence.
        const c = r[0].confidence;
        if (typeof c === "number" && c > 0) confidence = Math.min(confidence ?? 1, c);
      }
    }
    Object.assign(t, { final, interim, confidence });
    useVoice.setState({ heard: heardOf(t) });
    clearTimeout(t.timers.nospeech);
    clearTimeout(t.timers.silence);
    t.timers.silence = setTimeout(() => stopRecording(t), interim.trim() ? INTERIM_SILENCE_MS : END_SILENCE_MS);
  };
  rec.onerror = (e) => {
    if (turn !== t || e.error === "aborted") return;
    t.error = e.error;
    if (e.error !== "no-speech") t.reviewOnly = true;
  };
  rec.onend = () => turn === t && finish(t);
  t.timers.nospeech = setTimeout(() => stopRecording(t), NO_SPEECH_MS);
  t.timers.max = setTimeout(() => stopRecording(t), MAX_TURN_MS);
  try {
    rec.start();
  } catch {
    t.error = "start-failed";
    finish(t);
  }
}

/** Ask for the last words. Some browsers never report the end, so it is assumed after a moment. */
function stopRecording(t: Turn) {
  if (turn !== t || t.stopping) return;
  t.stopping = true;
  clearTimers(t);
  if (heardOf(t)) voice().go("transcribing");
  t.timers.stop = setTimeout(() => finish(t), 1500);
  t.rec.stop();
}

function finish(t: Turn) {
  if (turn !== t) return;
  clearTimers(t);
  turn = null;
  try {
    t.rec.abort();
  } catch {
    /* already stopped */
  }
  const heard = heardOf(t);
  const text = t.draft ? `${t.draft} ${heard}`.trim() : heard;
  const s = voice();
  if (t.error && t.error !== "no-speech") {
    setHandsFree(false);
    if (heard) useVoice.setState({ text, inputMethod: "browser_speech", review: true });
    return s.fail(ERROR_TEXT[t.error] ?? OTHER_ERROR_TEXT, "mic");
  }
  if (!heard) return silent(t);
  silentTurns = 0;
  const unsure = t.reviewOnly || t.draft !== "" || !t.final.trim() || (t.confidence !== null && t.confidence < MIN_CONFIDENCE);
  useVoice.setState({ heard, text, inputMethod: "browser_speech", review: unsure });
  if (unsure) s.go("reviewing");
  else s.submit(text, { utteranceId: t.id, confidence: t.confidence, method: "browser_speech" });
}

function silent(t: Turn) {
  const s = voice();
  if (t.reviewOnly) return s.settle(); // stopped on purpose
  if (!s.handsFree) return s.fail(ERROR_TEXT["no-speech"], "mic");
  s.settle();
  if (++silentTurns >= MAX_SILENT_TURNS) {
    setHandsFree(false);
    useVoice.setState({ notice: "Hands-free stopped because I heard nothing. Press Talk to Chirag to start again, or type." });
  } else scheduleResume();
}

/** Finish this turn now: what was heard is sent (or reviewed) as usual. */
export function stopListening() {
  if (!turn) return external?.cancel();
  if (heardOf(turn)) return stopRecording(turn);
  turn.reviewOnly = true;
  const t = turn;
  stopRecording(t);
}

/** Drop this turn: nothing is sent. */
export function cancelMic() {
  external?.cancel();
  const t = turn;
  if (!t) return;
  turn = null;
  clearTimers(t);
  t.rec.abort();
  useVoice.setState({ heard: "" });
  voice().settle();
}

/** The optional Wispr API microphone reports in here, so the one state machine and the one owner rule still hold. */
export function claimMic(owner: { cancel: () => void }): boolean {
  if (turn) cancelMic();
  if (external) return false;
  stopSpeaking();
  voice().abandonTurn();
  if (!voice().go("requesting_permission")) return false;
  external = owner;
  return true;
}
export function releaseMic(owner: { cancel: () => void }) {
  if (external !== owner) return;
  external = null;
  if (MIC_STATES.includes(voice().phase)) voice().settle();
}

// ------------------------------------------------------------------------------------------------ hands-free
export function setHandsFree(on: boolean) {
  if (resumeTimer) clearTimeout(resumeTimer);
  resumeTimer = null;
  if (on === voice().handsFree) return;
  if (!on) {
    useVoice.setState({ handsFree: false });
    if (turn && !heardOf(turn)) cancelMic();
    return;
  }
  if (!micSupported()) return voice().fail(UNSUPPORTED_TEXT, "mic");
  silentTurns = 0;
  useVoice.setState({ handsFree: true, notice: null });
  // Switching it on is the learner's click. If Chirag is speaking he finishes first.
  if (speechBusy()) scheduleResume();
  else if (!micActive() && RESTING.includes(voice().phase)) begin();
  else if (voice().phase === "error") begin();
}

const mayResume = () => {
  const s = voice();
  return s.handsFree && !micActive() && RESTING.includes(s.phase) && !s.session?.busy && !s.text.trim() && document.visibilityState !== "hidden";
};
function scheduleResume() {
  if (resumeTimer || !mayResume()) return;
  resumeTimer = setTimeout(() => {
    resumeTimer = null;
    if (!mayResume()) return;
    if (speechBusy()) return scheduleResume();
    begin();
  }, RESUME_DELAY_MS);
}

/** Stop everything that listens (Escape, the stop button). Returns whether there was anything to stop. */
export function stopAll(): boolean {
  if (!micActive() && !voice().handsFree) return false;
  setHandsFree(false);
  cancelMic();
  return true;
}

// ------------------------------------------------------------------------------------------------ wiring
micHooks.cancel = cancelMic;
micHooks.active = micActive;

// Chirag may not speak while the learner is heard. An idle hands-free microphone gives way instead.
speechGate.mayStart = (force) => {
  if (external) return false;
  if (!turn) return true;
  if (!force && (!voice().handsFree || heardOf(turn))) return false;
  cancelMic();
  return true;
};

useSpeechStore.subscribe((now, before) => {
  if (now.speaking === before.speaking) return;
  if (now.speaking) voice().go("speaking");
  else if (voice().phase === "speaking") voice().settle();
  scheduleResume();
});

useVoice.subscribe((now, before) => {
  if (!now.handsFree) return;
  if (now.phase === "error" && before.phase !== "error") return setHandsFree(false);
  scheduleResume();
});

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "hidden") return;
    if (voice().handsFree) {
      setHandsFree(false);
      useVoice.setState({ notice: "Hands-free stopped because the page was hidden." });
    }
    external?.cancel();
    if (turn) {
      turn.reviewOnly = true;
      stopRecording(turn);
    }
  });
  // Registered when the app starts, so it is asked before the world's own Escape handlers.
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Escape" || !stopAll()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
}
