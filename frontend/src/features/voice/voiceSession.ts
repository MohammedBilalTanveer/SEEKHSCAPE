/**
 * The one conversation between the student and Chirag, shared by every subject and by the home page.
 *
 * Every input path (browser speech, Wispr desktop dictation, the optional Wispr API, typing) fills the same
 * transcript and goes through submit() -> POST /api/conversation/message. The server classifies the utterance and
 * returns a short reply plus validated actions (open a world, start a tour, guide to a waypoint, a scene control,
 * speech control...). A mission explanation comes back as SUBMIT_MISSION_ANSWER and is handed to the world's own
 * tutor (onSubmit), so lesson evaluation and simulation checks are unchanged. Worlds supply context only.
 */
import { useEffect } from "react";
import { create } from "zustand";
import { api } from "../../api/client";
import type { ConversationAction, ConversationResponse } from "../../api/types";
import { CATALOG, offlineDiscover, topicById } from "../conversation/catalog";
import { registry, type ControlOutcome } from "../conversation/worldActions";
import { useExploration } from "../exploration/explorationStore";
import { isTourActive, useTour } from "../tours/tourStore";
import { isReplyLanguage, preferredFor, readHinglishLocale, readLanguage, writeHinglishLocale, writeLanguage, type HinglishLocale, type VoiceLanguage } from "./languages";
import { repeatSlower, speak, stopSpeaking, useSpeechStore } from "./speech";
import type { VoiceLifecycle } from "./voiceControls";
import { canGo, RESTING } from "./voiceMachine";

export interface LearningContext {
  subjectId: string;
  topicId: string;
  worldId: string;
  missionId: string;
  currentObjective?: string;
  focusedObjectId?: string | null;
  observedState?: Record<string, unknown>;
  language: string;
}

export interface VoiceReply {
  message: string;
  followUp?: string | null;
}

export interface VoiceSessionConfig {
  context: Omit<LearningContext, "language">;
  /** Chirag's current question. */
  question: string | null | undefined;
  onSubmit: (text: string, context: LearningContext) => void;
  busy: boolean;
  error?: string | null;
  reply: VoiceReply | null;
  placeholder?: string;
  submitLabel?: string;
}

export interface Turn {
  id: number;
  who: "chirag" | "you";
  text: string;
  world: string;
}

export type InputMethod = "typed" | "wispr_desktop" | "browser_speech" | "wispr_api";

/** A question Chirag asked waits this long for its answer; after that "yes" no longer means anything. */
export const PENDING_TTL_MS = 120_000;

const MAX_TEXT = 1000;

/** One id per turn: a repeated id is ignored, and a reply to another id is dropped. */
export const newUtteranceId = (): string => globalThis.crypto?.randomUUID?.() ?? `u${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

/** Filled in by recogniser.ts, which depends on this module. */
export const micHooks: { cancel: () => void; active: () => boolean } = { cancel: () => undefined, active: () => false };

const SESSION_ID = (() => {
  try {
    const k = "seekhscape.conversation.session";
    const v = sessionStorage.getItem(k) ?? `c${Math.random().toString(36).slice(2, 12)}`;
    sessionStorage.setItem(k, v);
    return v;
  } catch {
    return "anon";
  }
})();

export interface SubmitOptions {
  utteranceId?: string;
  /** Only when the recogniser gave one. */
  confidence?: number | null;
  method?: InputMethod;
}

interface VoiceSessionState {
  session: VoiceSessionConfig | null;
  text: string;
  lastSent: string;
  turns: Turn[];
  language: VoiceLanguage;
  hinglishLocale: HinglishLocale;
  followUp: string | null;
  focusToken: number;
  /** The one voice lifecycle, changed only through go() and settle(). */
  phase: VoiceLifecycle;
  /** What the microphone has heard in this turn. */
  heard: string;
  /** The text in the box came from an unsure recogniser and must be checked first. */
  review: boolean;
  handsFree: boolean;
  micError: string | null;
  /** A neutral note, e.g. why hands-free stopped. */
  notice: string | null;
  /** How the current transcript arrived (shown as the active provider). */
  inputMethod: InputMethod;
  /** An action waiting for "yes" (a fuzzy destination, a reset, an offered world) or for a missing detail. */
  pendingAction: ConversationAction | null;
  /** Where the pending action was asked about. */
  pendingPlace: string | null;
  /** Chirag's question for the missing detail. */
  clarification: string | null;
  options: { topic_id: string; title: string }[];
  providerStatus: string | null;
  lastProvider: ConversationResponse["provider"] | null;
  /** The last reply was a general answer while a mission was open: offer to send the text as the answer instead. */
  answerInstead: string | null;
  error: string | null;
  /** The dock's conversation history and settings are open (also opened from the world's Chirag button). */
  dockOpen: boolean;
  setText: (t: string, method?: InputMethod) => void;
  setLanguage: (l: VoiceLanguage) => void;
  setHinglishLocale: (l: HinglishLocale) => void;
  /** Make a legal transition; an illegal one is refused and changes nothing. */
  go: (to: VoiceLifecycle) => boolean;
  /** Whatever was happening is over: move to the state the rest of the page implies. */
  settle: () => void;
  fail: (message: string, source?: "mic") => void;
  submit: (latest?: string, opts?: SubmitOptions) => void;
  sendAsAnswer: () => void;
  addTurn: (who: Turn["who"], text: string) => void;
  receive: (r: VoiceReply) => void;
  answerFollowUp: (q?: string) => void;
  /** Stop waiting for Chirag: the words go back into the box. */
  cancel: () => void;
  /** A newer turn has begun: the reply to this one is no longer wanted. */
  abandonTurn: () => void;
  /** Throw away the words waiting for review. */
  discard: () => void;
  setPending: (a: ConversationAction | null, clarification?: string | null) => void;
  cancelPending: () => void;
  clearConversation: () => void;
}

let n = 0;
/** The one request in flight: a newer message, a cancel or leaving the page makes its answer irrelevant. */
let pending: AbortController | null = null;
const handled = new Set<string>();
let expiry: ReturnType<typeof setTimeout> | undefined;

const drop = () => {
  pending?.abort();
  pending = null;
};

function attempt<T>(read: () => T): T | null {
  try {
    return read();
  } catch {
    return null;
  }
}

/** What a quiet moment is: a question waiting for "yes", a quiz, a tour, or nothing. */
function resting(s: Pick<VoiceSessionState, "pendingAction">): VoiceLifecycle {
  if (s.pendingAction) return "awaiting_confirmation";
  if (attempt(() => registry.quiz?.context() ?? null)) return "quiz";
  const { status } = useTour.getState();
  if (status === "paused") return "paused";
  return status === "introducing" || status === "guiding_to_stop" || status === "explaining_stop" ? "guiding" : "idle";
}

export const useVoice = create<VoiceSessionState>((set, get) => ({
  session: null,
  text: "",
  lastSent: "",
  turns: [],
  language: readLanguage(),
  hinglishLocale: readHinglishLocale(),
  followUp: null,
  focusToken: 0,
  phase: "idle",
  heard: "",
  review: false,
  handsFree: false, // off on every page load
  micError: null,
  notice: null,
  inputMethod: "typed",
  pendingAction: null,
  pendingPlace: null,
  clarification: null,
  options: [],
  providerStatus: null,
  lastProvider: null,
  answerInstead: null,
  error: null,
  dockOpen: false,
  setText: (text, method) => {
    set({ text, ...(method ? { inputMethod: method } : {}), ...(text ? {} : { review: false }) });
    const { phase } = get();
    if (text && (RESTING.includes(phase) || phase === "error")) get().go("reviewing");
    else if (!text && phase === "reviewing") get().settle();
  },
  setLanguage: (language) => {
    writeLanguage(language);
    set({ language });
  },
  setHinglishLocale: (hinglishLocale) => {
    writeHinglishLocale(hinglishLocale);
    set({ hinglishLocale });
  },
  go: (to) => {
    const from = get().phase;
    if (!canGo(from, to)) return false;
    if (from !== to) set({ phase: to });
    return true;
  },
  settle: () => {
    const s = get();
    if (micHooks.active() || pending) return;
    if (s.error || s.micError) s.go("error");
    else if (s.text.trim()) s.go("reviewing") || s.go("idle");
    else if (!(useSpeechStore.getState().speaking && s.go("speaking"))) s.go(resting(s));
  },
  fail: (message, source) => {
    set(source === "mic" ? { micError: message } : { error: message });
    get().go("error");
  },
  addTurn: (who, text) => {
    const t = get().turns;
    if (t.length && t[t.length - 1].who === who && t[t.length - 1].text === text) return;
    set({ turns: [...t.slice(-39), { id: ++n, who, text, world: get().session?.context.worldId ?? "" }] });
  },
  submit: (latest, opts = {}) => {
    const { session, phase, lastSent } = get();
    const text = (latest ?? get().text).trim();
    const id = opts.utteranceId ?? newUtteranceId();
    if (!text || handled.has(id)) return;
    if (pending && text === lastSent && phase !== "idle") return; // a double click is one turn
    if (text.length > MAX_TEXT) {
      set({ text, review: false, notice: `That is too long to send at once (${text.length} of ${MAX_TEXT} characters). Please shorten it.` });
      return get().settle();
    }
    if (session?.busy) {
      // The world's tutor is still reading the last answer: keep the words for later.
      set({ text, ...(opts.method ? { inputMethod: opts.method } : {}) });
      return get().settle();
    }
    handled.add(id);
    if (handled.size > 60) handled.delete([...handled][0]);
    micHooks.cancel(); // typing wins over a microphone that is still open
    drop();
    stopSpeaking();
    get().addTurn("you", text);
    set({ lastSent: text, text, heard: "", review: false, error: null, micError: null, notice: null, answerInstead: null, options: [], ...(opts.method ? { inputMethod: opts.method } : {}) });
    if (!get().go("understanding")) get().go("idle") && get().go("understanding");
    void converse(text, id, opts.confidence ?? null);
  },
  sendAsAnswer: () => {
    const { answerInstead, session, language } = get();
    if (!answerInstead || !session) return;
    set({ answerInstead: null });
    session.onSubmit(answerInstead, { ...session.context, language: preferredFor(language, answerInstead) });
  },
  receive: (r) => {
    get().addTurn("chirag", r.followUp ? `${r.message} ${r.followUp}` : r.message);
    set({ followUp: r.followUp ?? null, text: "", review: false, error: null });
    get().settle();
    speak(`${r.message} ${r.followUp ?? ""}`, { lang: replyLang() });
  },
  answerFollowUp: (q) => set({ followUp: q ?? get().followUp, text: "", focusToken: get().focusToken + 1 }),
  cancel: () => {
    const { phase, lastSent, review } = get();
    if (pending || phase === "thinking" || phase === "understanding") {
      drop();
      set({ text: lastSent });
      get().settle();
    } else if (review) get().discard();
  },
  abandonTurn: () => {
    if (!pending) return;
    drop();
    set({ text: "" });
    get().settle();
  },
  discard: () => {
    set({ text: "", heard: "", review: false, micError: null });
    get().settle();
  },
  setPending: (pendingAction, clarification = null) => {
    clearTimeout(expiry);
    set({ pendingAction, clarification, pendingPlace: pendingAction ? herePlace() : null });
    if (!pendingAction) return;
    expiry = setTimeout(() => {
      get().setPending(null);
      if (RESTING.includes(get().phase)) get().settle();
    }, PENDING_TTL_MS);
  },
  cancelPending: () => {
    if (!get().pendingAction) return;
    get().setPending(null);
    get().settle();
    chiragSays("Cancelled. I didn't change anything.");
  },
  clearConversation: () => {
    drop();
    micHooks.cancel();
    get().setPending(null);
    set({ turns: [], options: [], followUp: null, answerInstead: null, text: "", heard: "", review: false, error: null, micError: null, notice: null });
    get().settle();
  },
}));

// A tour that starts, pauses or ends changes what a quiet moment is called.
useTour.subscribe(() => {
  const s = useVoice.getState();
  if (RESTING.includes(s.phase)) s.settle();
});

const replyLang = () => preferredFor(useVoice.getState().language, "");

/** The question on screen right now: Chirag's follow-up wins until the world asks something new. */
export const currentQuestion = (s: Pick<VoiceSessionState, "followUp" | "session">) => s.followUp ?? s.session?.question ?? null;

export function replay() {
  const { lastSpoken, lastLang } = useSpeechStore.getState();
  if (lastSpoken) speak(lastSpoken, { force: true, lang: lastLang });
}

/** Say something as Chirag: spoken (unless muted), captioned and kept in the conversation history. */
export function chiragSays(text: string, lang?: string) {
  if (!text.trim()) return;
  useVoice.getState().addTurn("chirag", text);
  speak(text, { lang: lang ?? replyLang() });
}

// ------------------------------------------------------------------------------------------- pipeline
function currentWorldId(): string | null {
  if (registry.world.conversationWorld) return registry.world.conversationWorld;
  if (!useVoice.getState().session) return null;
  return useExploration.getState().worldId ?? useVoice.getState().session?.context.worldId ?? null;
}

/** Where the learner is: the world and the address. A reply or a question belongs to the place it was sent from. */
const here = () => `${window.location.pathname}${window.location.search}`;
const herePlace = () => `${currentWorldId() ?? ""}|${here()}`;

/** The world or the address changed: an answer, a question or a choice from the old place must not act in the new one. */
export function placeChanged() {
  const s = useVoice.getState();
  if (pending) s.abandonTurn();
  if (s.pendingAction || s.clarification) s.setPending(null);
  if (s.options.length || s.answerInstead) useVoice.setState({ options: [], answerInstead: null });
  if (RESTING.includes(useVoice.getState().phase)) useVoice.getState().settle();
}
useExploration.subscribe((now, before) => now.worldId !== before.worldId && placeChanged());

let lastPlace = "";

function submitToWorld(text: string) {
  const { session, language } = useVoice.getState();
  if (!session) return false;
  useVoice.getState().settle();
  session.onSubmit(text, { ...session.context, language: preferredFor(language, text) });
  return true;
}

async function converse(text: string, id: string, confidence: number | null) {
  const mine = (pending = new AbortController());
  // A question asked in another world is over: "yes" here must not act there.
  if (useVoice.getState().pendingAction && useVoice.getState().pendingPlace !== herePlace()) useVoice.getState().setPending(null);
  const s = useVoice.getState();
  const ex = useExploration.getState();
  const quiz = attempt(() => registry.quiz?.context() ?? null);
  const experiment = attempt(() => registry.world.describe?.() ?? null);
  const place = herePlace();
  try {
    const request = api.conversation(
      {
        session_id: SESSION_ID,
        text,
        utterance_id: id,
        ...(confidence === null ? {} : { confidence }),
        input_method: s.inputMethod,
        preferred_language: preferredFor(s.language, text),
        route: here().slice(0, 200),
        subject: s.session?.context.subjectId ?? null,
        world_id: currentWorldId(),
        mission_id: s.session?.context.missionId || null,
        objective: s.session?.context.currentObjective?.slice(0, 400) ?? null,
        inspected_object_id: (ex.inspectingId ?? s.session?.context.focusedObjectId)?.slice(0, 64) ?? null,
        available_waypoints: s.session && ex.waypoints.length && !registry.world.conversationWorld ? ex.waypoints.slice(0, 40).map((w) => w.id) : null,
        available_controls: registry.world.controls ? Object.keys(registry.world.controls).slice(0, 24) : null,
        tour_active: isTourActive(useTour.getState().status),
        ...(experiment ? { experiment: Object.fromEntries(Object.entries(experiment).slice(0, 12).map(([k, v]) => [k, String(v).slice(0, 200)])) } : {}),
        quiz: quiz && { ...quiz, question: quiz.question.slice(0, 500), options: quiz.options.slice(0, 6).map((o) => ({ ...o, text: o.text.slice(0, 300) })) },
        pending_action: s.pendingAction,
        history: s.turns.slice(-8).map((t) => ({ role: t.who === "you" ? "student" : "chirag", text: t.text.slice(0, 500) })),
      },
      mine.signal,
    );
    s.go("thinking");
    const r = await request;
    if (pending !== mine) return; // superseded or cancelled
    pending = null;
    if (r.utterance_id && r.utterance_id !== id) {
      useVoice.setState({ text });
      return useVoice.getState().fail("That reply was for an earlier message, so I ignored it.");
    }
    if (herePlace() !== place) {
      useVoice.setState({ text: "", notice: "You moved to another place, so I dropped that reply. Ask me again here." });
      return useVoice.getState().settle();
    }
    handleResponse(r, text);
  } catch (e) {
    if (pending !== mine) return;
    pending = null;
    const status = (e as { status?: number }).status ?? 0;
    if (status >= 400 && status < 500) {
      // The server answered and refused this message: it is not offline, so nothing is guessed from the words.
      useVoice.setState({ text });
      return useVoice.getState().fail(status === 429 ? "That was a lot of messages at once. Wait a moment, then send again." : "The server could not read that message. Change it a little and send it again.");
    }
    // The server is unreachable: keep the learner moving with what the browser knows.
    const topic = offlineDiscover(text);
    if (topic) {
      useVoice.setState({ text: "" });
      useVoice.getState().settle();
      chiragSays(`Let's go to ${topic.title}.`, "en");
      return execute({ type: "OPEN_TOPIC", topic_id: topic.id, route: topic.route, tour_id: topic.tour_id, start_tour: Boolean(topic.tour_id) }, text);
    }
    // A quiz answer is never graded as a mission explanation.
    if (!quiz && submitToWorld(text)) return;
    useVoice.setState({ text });
    useVoice.getState().fail("I can't reach the server right now. Your words are safe: try again in a moment.");
  }
}

/** The handler of these actions reports what really happened, so nothing is announced beforehand. */
const REPORTS_ITSELF: ConversationAction["type"][] = ["CONTROL_EXPERIMENT", "CLOSE_PANEL", "START_QUIZ", "QUIZ_ANSWER", "QUIZ_CONTROL"];

function handleResponse(r: ConversationResponse, text: string) {
  const s = useVoice.getState();
  s.setPending(r.pending_action, r.clarification ?? null);
  useVoice.setState({
    clarification: r.clarification ?? null,
    options: r.options,
    providerStatus: r.provider_status,
    lastProvider: r.provider,
    text: "",
    // A question answered while a mission is open: the learner may have meant it as their explanation.
    answerInstead: r.intent === "GENERAL_QA" && s.session?.context.missionId ? text : null,
  });
  s.settle();
  const asks = r.clarification && !r.message.includes(r.clarification) ? r.clarification : "";
  const said = r.actions.some((a) => REPORTS_ITSELF.includes(a.type) && !a.missing) ? "" : r.message;
  chiragSays([said, asks].filter(Boolean).join(" "), r.language);
  for (const a of r.actions) execute(a, text);
}

const DEFAULT_PLACE: Record<string, [string, string]> = { "/history/india": ["site", "mohenjo-daro"], "/history/ancient-egypt": ["place", "giza"] };
/** Path and query in one spelling: the default place of a page is the same as not naming it. */
function normalRoute(route: string): string {
  const url = new URL(route, window.location.origin);
  const def = DEFAULT_PLACE[url.pathname];
  if (def && url.searchParams.get(def[0]) === def[1]) url.searchParams.delete(def[0]);
  url.searchParams.sort();
  return `${url.pathname}${url.search}`;
}
/** Already there: same address, and the page is really showing that world (a page can switch place without its address). */
const alreadyAt = (route: string, world: string | null) => normalRoute(route) === normalRoute(here()) && (!world || !currentWorldId() || world === currentWorldId());

/** The line for what a handler reports. `state` is added only when `say` does not already tell it. */
function lineOf(out: ControlOutcome, plain: string): string {
  if (out === undefined) return plain;
  if (typeof out === "string") return out;
  return [out.say, out.state && !out.say.includes(out.state) ? out.state : "", out.next ?? ""].filter(Boolean).join(" ");
}

/** Execute one server-validated action, but only through handlers this page has registered. */
export function execute(a: ConversationAction, text: string) {
  const s = useVoice.getState();
  if (a.missing) return chiragSays("I need one more detail before I can do that, so nothing has changed.");
  // For OPEN_TOPIC the world is the destination; every other action belongs to the world it was checked against.
  if (a.type !== "OPEN_TOPIC" && a.world_id && a.world_id !== "*" && a.world_id !== currentWorldId()) return chiragSays("That belongs to another place, so I didn't do it here.");
  if (a.type !== "SUBMIT_MISSION_ANSWER" && a.type !== "OPEN_TOPIC") s.go("executing");
  try {
    run(a, text);
  } catch {
    const line = "That didn't work. Check what is on screen, then try again.";
    s.addTurn("chirag", line);
    s.fail(line);
    speak(line);
  }
  if (useVoice.getState().phase === "executing") useVoice.getState().settle();
}

const noQuiz = "I can't run a quiz here. Ask me a question about this topic instead.";

function run(a: ConversationAction, text: string): void {
  const ex = useExploration.getState();
  const tour = useTour.getState();
  switch (a.type) {
    case "OPEN_TOPIC": {
      const topic = topicById(a.topic_id);
      if (!topic) return; // only places this build knows; a route in the reply is never followed
      const route = topic.route;
      if (a.start_tour && a.tour_id) tour.request(a.tour_id, a.waypoint_id);
      if (alreadyAt(route, topic.world_id)) return;
      useVoice.getState().go("navigating");
      // Normally the new world settles this; a page without one must not stay "Going there..." for ever.
      setTimeout(() => useVoice.getState().phase === "navigating" && useVoice.getState().settle(), 4000);
      registry.navigate?.(route);
      return;
    }
    case "NAVIGATE_TO_WAYPOINT": {
      if (registry.world.openStop && a.waypoint_id?.startsWith("field:")) return registry.world.openStop(a.waypoint_id);
      const wp = ex.waypoints.find((w) => w.id === a.waypoint_id);
      if (!wp) return chiragSays("I can't find that place in this world.");
      if (a.mode === "teleport") {
        // keep the target when jumping to the stop the tour is guiding to, so arrival still explains it
        if (tour.target?.waypointId !== wp.id) tour.setTarget(null);
        ex.goTo(wp.pos, wp.yaw, wp.pitch ?? 0);
        ex.say(`Guided jump to: ${wp.label}`);
        useTour.setState({ jumped: true });
      } else {
        tour.setTarget({ waypointId: wp.id, label: wp.label, pos: wp.pos });
      }
      return;
    }
    case "TOUR_CONTROL":
      if (a.control === "next") return tour.next();
      if (a.control === "previous") return tour.previous();
      if (a.control === "pause") return tour.pause();
      if (a.control === "resume") return tour.resume();
      if (a.control === "free_explore") return tour.freeExplore();
      return;
    case "SPEECH_CONTROL":
      if (a.control === "stop") return stopSpeaking();
      if (a.control === "repeat") return replay();
      if (a.control === "slower") return repeatSlower();
      return;
    case "SET_LANGUAGE": // only ever sent because the learner asked for it
      if (isReplyLanguage(a.language)) useVoice.getState().setLanguage(a.language);
      return;
    case "CONTROL_EXPERIMENT": {
      const fn = a.control_id ? registry.world.controls?.[a.control_id] : undefined;
      if (!fn) return chiragSays("I can't do that here.");
      const control = CATALOG.controls.find((c) => c.id === a.control_id);
      // undefined: say a plain confirmation; "": the world already spoke; text: the world's own result or refusal
      return chiragSays(lineOf(fn(a.value, a.params ?? {}), `${control?.label ?? "Done"}${a.value ? `: ${a.value}` : ""}.`));
    }
    case "CLOSE_PANEL": {
      if (registry.quiz?.close?.()) return chiragSays("Closed the quiz.");
      if (registry.world.closePanel?.()) return chiragSays("Closed.");
      if (useVoice.getState().dockOpen) {
        useVoice.setState({ dockOpen: false });
        return chiragSays("Closed the conversation panel.");
      }
      return chiragSays("There is no open panel to close.");
    }
    case "START_QUIZ":
      if (!registry.quiz || !a.topic_id) return chiragSays(noQuiz);
      return registry.quiz.start(a.topic_id);
    case "QUIZ_ANSWER":
      if (!registry.quiz?.context() || !a.value) return chiragSays("There is no quiz question on screen. Say \"quiz me\" to start one.");
      return registry.quiz.answer(a.value);
    case "QUIZ_CONTROL":
      if (!registry.quiz) return chiragSays(noQuiz);
      switch (a.control) {
        case "next": case "repeat": case "hint": case "explain": case "finish": case "again":
          return registry.quiz.control(a.control);
      }
      return;
    case "SHOW_HINT":
      return registry.world.showHint?.();
    case "EXPLAIN_FOCUS":
      if (registry.world.explainFocus) return registry.world.explainFocus();
      return replay();
    case "SUBMIT_MISSION_ANSWER":
      if (!submitToWorld(text)) chiragSays("There's no question to answer here yet. Open a world and I'll ask you one.");
      return;
  }
}

/** Registers the active world with the shared dock. Call once per world page. */
export function useVoiceSession(cfg: VoiceSessionConfig) {
  useEffect(() => {
    useVoice.setState({ session: cfg });
    // a page can change place (a field trip, a chamber) without a new address or a new WorldDef
    if (lastPlace !== herePlace()) {
      lastPlace = herePlace();
      placeChanged();
    }
  });
  useEffect(() => {
    if (useVoice.getState().phase === "navigating") useVoice.getState().settle(); // arrived
    return () => leaveWorld(true);
  }, []);
  // The same page can show another world (the history site tabs).
  const world = cfg.context.worldId;
  useEffect(() => () => leaveWorld(false), [world]);
  const key = `${cfg.context.missionId}|${cfg.context.focusedObjectId ?? ""}`;
  useEffect(() => {
    useVoice.setState({ followUp: null });
  }, [key]);
  useEffect(() => {
    if (cfg.reply) useVoice.getState().receive(cfg.reply);
    // a new reply object is a new answer

  }, [cfg.reply]);
  // The tutor could not answer: put the student's words back so nothing is lost.
  useEffect(() => {
    if (!cfg.error) return;
    useVoice.setState((s) => ({ text: s.text || s.lastSent }));
    useVoice.getState().fail(cfg.error);
  }, [cfg.error]);
}

/** Words, questions and answers about the old world must not arrive in the new one. */
function leaveWorld(closing: boolean) {
  const s = useVoice.getState();
  drop();
  micHooks.cancel();
  s.setPending(null);
  useVoice.setState({ followUp: null, text: "", heard: "", review: false, options: [], answerInstead: null, error: null, micError: null, ...(closing ? { session: null } : {}) });
  if (useVoice.getState().phase !== "navigating") useVoice.getState().settle();
}
