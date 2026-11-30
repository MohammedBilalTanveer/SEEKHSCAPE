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
import type { ConversationAction, ConversationResponse, ReplyLanguage } from "../../api/types";
import { CATALOG, offlineDiscover, topicById } from "../conversation/catalog";
import { registry } from "../conversation/worldActions";
import { useExploration } from "../exploration/explorationStore";
import { isTourActive, useTour } from "../tours/tourStore";
import { repeatSlower, speak, stopSpeaking, useSpeechStore } from "./speech";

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
/** idle -> (listening -> reviewing) -> thinking -> (speaking) -> idle; error keeps the transcript. */
export type VoicePhase = "idle" | "listening" | "reviewing" | "thinking" | "error";

/** Preferred language. English is reviewed; Hindi replies are beta; Kannada is dictation only (replies in English). */
export const VOICE_LANGUAGES = [
  { id: "en", label: "English", locale: "en-IN", note: null },
  { id: "hi", label: "Hindi (beta)", locale: "hi-IN", note: "Beta: Chirag's own lines are draft Hindi; lesson facts stay in English unless the AI service is on. Hindi recognition is untested." },
  { id: "kn", label: "Kannada (beta, dictation only)", locale: "kn-IN", note: "Beta: Kannada recognition is untested, and Chirag replies in English." },
] as const;
export type VoiceLanguage = (typeof VOICE_LANGUAGES)[number]["id"];
export const localeOf = (id: VoiceLanguage) => VOICE_LANGUAGES.find((l) => l.id === id)!.locale;

const LANG_KEY = "seekhscape.voice.language.v1";
const readLanguage = (): VoiceLanguage => {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === "hi" || v === "kn" ? v : "en";
  } catch {
    return "en";
  }
};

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

interface VoiceSessionState {
  session: VoiceSessionConfig | null;
  text: string;
  lastSent: string;
  turns: Turn[];
  language: VoiceLanguage;
  followUp: string | null;
  focusToken: number;
  phase: VoicePhase;
  /** How the current transcript arrived (shown as the active provider). */
  inputMethod: InputMethod;
  /** An action waiting for "yes" (a fuzzy destination, a reset, an offered world). */
  pendingAction: ConversationAction | null;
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
  setPhase: (p: VoicePhase) => void;
  submit: (latest?: string) => void;
  sendAsAnswer: () => void;
  addTurn: (who: Turn["who"], text: string) => void;
  receive: (r: VoiceReply) => void;
  answerFollowUp: (q?: string) => void;
  /** Stop waiting for Chirag: the words go back into the box. */
  cancel: () => void;
  clearConversation: () => void;
}

let n = 0;
/** The one request in flight: a newer message, a cancel or leaving the page makes its answer irrelevant. */
let pending: AbortController | null = null;

export const useVoice = create<VoiceSessionState>((set, get) => ({
  session: null,
  text: "",
  lastSent: "",
  turns: [],
  language: readLanguage(),
  followUp: null,
  focusToken: 0,
  phase: "idle",
  inputMethod: "typed",
  pendingAction: null,
  options: [],
  providerStatus: null,
  lastProvider: null,
  answerInstead: null,
  error: null,
  dockOpen: false,
  setText: (text, method) => set({ text, ...(method ? { inputMethod: method } : {}), ...(text && get().phase === "idle" ? { phase: "reviewing" } : {}), ...(!text && get().phase === "reviewing" ? { phase: "idle" } : {}) }),
  setLanguage: (language) => {
    try {
      localStorage.setItem(LANG_KEY, language);
    } catch {
      /* optional */
    }
    set({ language });
  },
  setPhase: (phase) => set({ phase }),
  addTurn: (who, text) => {
    const t = get().turns;
    if (t.length && t[t.length - 1].who === who && t[t.length - 1].text === text) return;
    set({ turns: [...t.slice(-39), { id: ++n, who, text, world: get().session?.context.worldId ?? "" }] });
  },
  submit: (latest) => {
    const { session, phase } = get();
    const text = (latest ?? get().text).trim();
    if (!text || phase === "thinking" || session?.busy) return;
    stopSpeaking();
    get().addTurn("you", text);
    set({ lastSent: text, text, phase: "thinking", error: null, answerInstead: null, options: [] });
    void converse(text);
  },
  sendAsAnswer: () => {
    const { answerInstead, session, language } = get();
    if (!answerInstead || !session) return;
    set({ answerInstead: null });
    session.onSubmit(answerInstead, { ...session.context, language });
  },
  receive: (r) => {
    get().addTurn("chirag", r.followUp ? `${r.message} ${r.followUp}` : r.message);
    set({ followUp: r.followUp ?? null, text: "", phase: "idle" });
    speak(`${r.message} ${r.followUp ?? ""}`, { lang: replyLang() });
  },
  answerFollowUp: (q) => set({ followUp: q ?? get().followUp, text: "", focusToken: get().focusToken + 1 }),
  cancel: () => {
    pending?.abort();
    pending = null;
    if (get().phase === "thinking") set({ phase: "reviewing", text: get().lastSent });
  },
  clearConversation: () => {
    pending?.abort();
    pending = null;
    set({ turns: [], pendingAction: null, options: [], followUp: null, answerInstead: null, text: "", phase: "idle", error: null });
  },
}));

const replyLang = (): string => (useVoice.getState().language === "hi" ? "hi" : "en");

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

function submitToWorld(text: string) {
  const { session, language } = useVoice.getState();
  if (!session) return false;
  useVoice.setState({ phase: "idle" });
  session.onSubmit(text, { ...session.context, language });
  return true;
}

async function converse(text: string) {
  pending?.abort();
  const mine = (pending = new AbortController());
  const s = useVoice.getState();
  const ex = useExploration.getState();
  const tour = useTour.getState();
  try {
    const r = await api.conversation({
      session_id: SESSION_ID,
      text,
      input_method: s.inputMethod,
      preferred_language: s.language as ReplyLanguage,
      route: `${window.location.pathname}${window.location.search}`,
      subject: s.session?.context.subjectId ?? null,
      world_id: currentWorldId(),
      mission_id: s.session?.context.missionId || null,
      objective: s.session?.context.currentObjective ?? null,
      inspected_object_id: ex.inspectingId ?? s.session?.context.focusedObjectId ?? null,
      available_waypoints: s.session && ex.waypoints.length && !registry.world.conversationWorld ? ex.waypoints.map((w) => w.id) : null,
      available_controls: registry.world.controls ? Object.keys(registry.world.controls) : null,
      tour_active: isTourActive(tour.status),
      pending_action: s.pendingAction,
      history: s.turns.slice(-8).map((t) => ({ role: t.who === "you" ? "student" : "chirag", text: t.text.slice(0, 500) })),
    }, mine.signal);
    if (mine.signal.aborted) return;
    handleResponse(r, text);
  } catch {
    if (mine.signal.aborted) return;
    // The server is unreachable: keep the learner moving with what the browser knows.
    const topic = offlineDiscover(text);
    if (topic) {
      useVoice.setState({ phase: "idle", text: "" });
      chiragSays(`Let's go to ${topic.title}.`, "en");
      return execute({ type: "OPEN_TOPIC", topic_id: topic.id, route: topic.route, tour_id: topic.tour_id, start_tour: Boolean(topic.tour_id) }, text);
    }
    if (submitToWorld(text)) return;
    useVoice.setState({ phase: "error", error: "I can't reach the server right now. Your words are safe: try again in a moment.", text });
  }
}

function handleResponse(r: ConversationResponse, text: string) {
  const s = useVoice.getState();
  useVoice.setState({
    pendingAction: r.pending_action,
    options: r.options,
    providerStatus: r.provider_status,
    lastProvider: r.provider,
    phase: "idle",
    text: "",
    // A question answered while a mission is open: the learner may have meant it as their explanation.
    answerInstead: r.intent === "GENERAL_QA" && s.session?.context.missionId ? text : null,
  });
  if (r.message) chiragSays(r.message, r.language);
  for (const a of r.actions) execute(a, text);
}

const sameRoute = (route: string) => `${window.location.pathname}${window.location.search}` === route || window.location.pathname === route.split("?")[0] && !route.includes("?");

/** Execute one server-validated action, but only through handlers this page has registered. */
export function execute(a: ConversationAction, text: string) {
  const ex = useExploration.getState();
  const tour = useTour.getState();
  switch (a.type) {
    case "OPEN_TOPIC": {
      const topic = topicById(a.topic_id);
      if (!topic) return; // only places this build knows; a route in the reply is never followed
      const route = topic.route;
      if (a.start_tour && a.tour_id) tour.request(a.tour_id, a.waypoint_id);
      if (!sameRoute(route)) registry.navigate?.(route);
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
    case "SET_LANGUAGE":
      if (a.language && (a.language === "en" || a.language === "hi" || a.language === "kn")) useVoice.getState().setLanguage(a.language);
      return;
    case "CONTROL_EXPERIMENT": {
      const fn = a.control_id ? registry.world.controls?.[a.control_id] : undefined;
      if (!fn) return chiragSays("I can't do that here.");
      if (a.missing) return; // a partial action waits for its argument and never runs
      const out = fn(a.value, a.params ?? {});
      const said = typeof out === "object" ? [out.say, out.state, out.next].filter(Boolean).join(" ") : out;
      const control = CATALOG.controls.find((c) => c.id === a.control_id);
      // undefined: say a plain confirmation; "": the world already spoke; text: the world's own result or refusal
      if (said === undefined) chiragSays(`${control?.label ?? "Done"}${a.value ? `: ${a.value}` : ""}.`);
      else if (said) chiragSays(said);
      return;
    }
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
  });
  useEffect(() => () => {
    if (useVoice.getState().phase === "thinking") useVoice.getState().cancel(); // an answer about the old world must not arrive in the new one
    useVoice.setState({ session: null, followUp: null, text: "", pendingAction: null, options: [], answerInstead: null });
  }, []);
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
    if (cfg.error) useVoice.setState((s) => ({ text: s.text || s.lastSent, phase: "error", error: cfg.error ?? null }));
  }, [cfg.error]);
}
