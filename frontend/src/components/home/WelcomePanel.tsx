/**
 * Chirag's welcome on the home page: a card at the bottom right on wide screens, a compact bottom sheet on small ones.
 * It shows by itself but never records, speaks or takes focus by itself. All voice work goes through useVoiceControls();
 * useVoice is only read (turns, options, a pending confirmation), except for the learner's own language choice.
 */
import { AlertCircle, ChevronDown, ChevronUp, Keyboard, Mic, Minus, Send, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { BRAND } from "../../config/brand";
import { CATALOG } from "../../features/conversation/catalog";
import { useHomePanel } from "../../features/voice/homePanel";
import { useVoiceControls, type VoiceControls, type VoiceLifecycle } from "../../features/voice/voiceControls";
import { useVoice } from "../../features/voice/voiceSession";
import { ChiragAvatar } from "./ChiragAvatar";
import { HOME_LANGUAGES } from "./languages";
import { welcome } from "./welcomeStore";
import "./home.css";

const GREETING = `Hi! I'm ${BRAND.companion}. What would you like to learn today?`;
const KEY = "seekhscape.home.panel.v1";
/** A subject with several worlds asks which one; Ancient Egypt opens straight away. */
const CHIPS: { label: string; prefix?: string }[] = [
  { label: "Science", prefix: "science." },
  { label: "Indian History", prefix: "history.india." },
  { label: "Ancient Egypt" },
  { label: "Geography", prefix: "geography." },
];
const BUSY: VoiceLifecycle[] = ["understanding", "navigating", "executing", "thinking"];
const HEARING: VoiceLifecycle[] = ["requesting_permission", "listening", "transcribing"];

const wasClosed = () => {
  try {
    return sessionStorage.getItem(KEY) === "closed";
  } catch {
    return false;
  }
};
const remember = (closed: boolean) => {
  try {
    if (closed) sessionStorage.setItem(KEY, "closed");
    else sessionStorage.removeItem(KEY);
  } catch {
    /* only a convenience */
  }
};

const chip = "inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-3.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan disabled:opacity-60";
const chipOff = `${chip} border-white/20 bg-white/5 text-white hover:bg-white/15`;
const iconBtn = "grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white/80 hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan";
const bigBtn = "inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-2 text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan";
const outlineBtn = `${bigBtn} border border-white/25 hover:bg-white/10`;

export function WelcomePanel() {
  // The two extras are offered by the full voice system and are optional in the contract.
  const c: VoiceControls & { discardReview?: () => void; notice?: string | null } = useVoiceControls();
  /** The words waiting in the conversation: unsure, cancelled or unsent. */
  const words = useVoice((s) => s.text);
  const turns = useVoice((s) => s.turns);
  const options = useVoice((s) => s.options);
  const pending = useVoice((s) => s.pendingAction);
  const language = useVoice((s) => s.language);
  const setLanguage = useVoice((s) => s.setLanguage);

  /** auto: open at the top of the page, a pill further down so that it never covers what is being read. */
  const [mode, setMode] = useState<"auto" | "open" | "closed">(() => (wasClosed() ? "closed" : "auto"));
  const [below, setBelow] = useState(false);
  const [typing, setTyping] = useState(false);
  const [more, setMore] = useState(false);
  const [draft, setDraft] = useState("");
  const [subject, setSubject] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ to: "panel" | "talk" | "input" | "pill" } | null>(null);
  const panel = useRef<HTMLElement>(null);
  const talkBtn = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const hearing = HEARING.includes(c.lifecycle);
  const busy = BUSY.includes(c.lifecycle);
  const speaking = c.lifecycle === "speaking";
  const open = mode === "open" || (mode === "auto" && !below);

  useEffect(() => {
    useHomePanel.getState().setPresent(true);
    return () => useHomePanel.getState().setPresent(false);
  }, []);
  useEffect(() => {
    const onScroll = () => {
      // never swap the panel away from under someone who is using it
      if (!panel.current?.contains(document.activeElement)) setBelow(window.scrollY > window.innerHeight * 0.35);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  // Uncertain or unsent words come back into the box so they can be corrected.
  useEffect(() => {
    if ((c.lifecycle === "reviewing" || c.lifecycle === "error") && words) {
      setDraft(words);
      setTyping(true);
      setMode("open");
    }
  }, [c.lifecycle, words]);
  useEffect(() => {
    if (!focus) return;
    const el = { panel, talk: talkBtn, input, pill }[focus.to].current ?? panel.current;
    el?.focus({ preventScroll: true });
  }, [focus]);

  const openPanel = () => {
    remember(false);
    setMode("open");
  };
  const collapse = () => {
    if (c.handsFree) c.setHandsFree(false);
    if (hearing) c.cancel(); // nothing records while the panel is hidden, and half a sentence is not sent
    remember(true);
    setMode("closed");
    setMore(false);
    if (opener.current?.isConnected) opener.current.focus();
    else setFocus({ to: "pill" });
    opener.current = null;
  };
  const say = (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    openPanel();
    setSubject(null);
    setDraft("");
    c.submitText(t);
  };
  const talk = () => {
    openPanel();
    setTyping(true); // the box stays at hand for correcting what was heard
    if (hearing) c.stopListening();
    else if (c.micSupported) c.talk();
    else setFocus({ to: "input" });
  };

  useEffect(() => {
    welcome.startTalking = (from) => {
      opener.current = from ?? null;
      openPanel();
      setTyping(true);
      if (c.micSupported && !hearing && !busy) c.talk();
      setFocus({ to: c.micSupported ? "talk" : "input" });
    };
    welcome.ask = (text, from) => {
      opener.current = from ?? null;
      openPanel();
      say(text);
      setFocus({ to: "panel" });
    };
  });
  useEffect(
    () => () => {
      welcome.startTalking = () => undefined;
      welcome.ask = () => undefined;
    },
    [],
  );

  useEffect(() => {
    const el = panel.current;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      collapse();
    };
    el?.addEventListener("keydown", onKey);
    return () => el?.removeEventListener("keydown", onKey);
  });

  if (!open)
    return (
      <button
        ref={pill}
        type="button"
        className="fixed bottom-4 right-4 z-30 inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/20 bg-brand-night py-1 pl-2 pr-4 text-sm font-semibold text-white shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan focus-visible:ring-offset-2"
        onClick={() => {
          opener.current = null;
          openPanel();
          setFocus({ to: "panel" });
        }}
        aria-expanded={false}
        aria-label={`Ask ${BRAND.companion}: open the welcome panel`}
      >
        <ChiragAvatar size={34} active={busy || speaking} /> Ask {BRAND.companion}
      </button>
    );

  const last = [...turns].reverse().find((t) => t.who === "chirag");
  const mine = [...turns].reverse().find((t) => t.who === "you");
  const choices = subject ? CATALOG.topics.filter((t) => t.status === "available" && t.id.startsWith(subject)) : [];
  const confirm = pending && !pending.missing; // a request with a missing part is answered in words, not Yes or No
  const dot = c.lifecycle === "error" ? "bg-red-400" : hearing ? "bg-rose-400 motion-safe:animate-pulse" : busy ? "bg-amber-300" : "bg-emerald-400";

  return (
    <section
      ref={panel}
      tabIndex={-1}
      aria-label={`Voice dock: welcome from ${BRAND.companion}`}
      className="welcome-sheet fixed inset-x-0 bottom-0 z-30 mx-auto max-h-[70svh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-white/15 bg-brand-night p-3 text-white shadow-[0_-12px_40px_-12px_rgb(0_0_0/0.6)] focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan lg:inset-x-auto lg:bottom-4 lg:right-4 lg:max-h-[calc(100svh-6rem)] lg:w-[360px] lg:rounded-2xl lg:p-4"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <div className="flex items-start gap-3">
        <ChiragAvatar size={44} active={hearing || busy || speaking} />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold leading-snug" aria-live="polite">
            <span className="sr-only">{BRAND.companion}: </span>
            {last?.text ?? GREETING}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-white/75" role="status">
            <span className={`h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden />
            {c.status}
          </p>
        </div>
        <button
          type="button"
          className={iconBtn}
          aria-expanded={more}
          aria-label={more ? "Hide conversation and voice options" : "Show conversation and voice options"}
          onClick={() => {
            openPanel();
            setMore(!more);
          }}
        >
          {more ? <ChevronDown size={18} aria-hidden /> : <ChevronUp size={18} aria-hidden />}
        </button>
        <button type="button" className={iconBtn} onClick={collapse} aria-label={`Hide ${BRAND.companion}`}>
          <Minus size={18} aria-hidden />
        </button>
      </div>

      {hearing && c.heard && (
        <p className="mt-2 text-sm text-white/85">
          <span className="font-semibold text-brand-cyan">Heard:</span> {c.heard}
        </p>
      )}
      {!hearing && mine && (
        <p className="mt-2 line-clamp-2 text-sm text-white/75">
          <span className="font-semibold text-brand-cyan">You:</span> {mine.text}
        </p>
      )}
      {c.error && (
        <p className="mt-2 flex gap-1.5 text-sm text-amber-200" role="alert">
          <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden /> {c.error}
        </p>
      )}

      {c.notice && <p className="mt-2 text-sm text-white/85">{c.notice}</p>}

      {(pending || options.length > 0) && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Answer ${BRAND.companion}`}>
          {confirm && (
            <>
              <button type="button" className={`${chip} border-brand-cyan bg-brand-cyan text-brand-night hover:brightness-110`} onClick={() => say("yes")} disabled={busy}>
                Yes
              </button>
              <button type="button" className={chipOff} onClick={() => say("no")} disabled={busy}>
                No
              </button>
            </>
          )}
          {pending?.missing && (
            <button type="button" className={chipOff} onClick={() => say("cancel")} disabled={busy}>
              Cancel
            </button>
          )}
          {options.map((o) => (
            <button type="button" key={o.topic_id} className={chipOff} onClick={() => say(`Take me to ${o.title}`)} disabled={busy}>
              {o.title}
            </button>
          ))}
        </div>
      )}

      <div className="mt-2 flex flex-wrap gap-2 lg:mt-3">
        {!busy && (
          <button
            ref={talkBtn}
            type="button"
            className={`${bigBtn} text-white ${hearing ? "bg-rose-700 hover:bg-rose-800" : "bg-brand-blue hover:bg-blue-700"}`}
            onClick={talk}
            aria-label={hearing ? "Stop listening" : `Talk to ${BRAND.companion}`}
          >
            {hearing ? <Square size={16} aria-hidden /> : <Mic size={18} aria-hidden />}
            {hearing ? "Stop" : `Talk to ${BRAND.companion}`}
          </button>
        )}
        {(busy || speaking) && (
          <button type="button" className={outlineBtn} onClick={c.cancel}>
            <Square size={16} aria-hidden /> Stop
          </button>
        )}
        {!typing && (
          <button
            type="button"
            className={outlineBtn}
            onClick={() => {
              openPanel();
              setTyping(true);
              setFocus({ to: "input" });
            }}
          >
            <Keyboard size={17} aria-hidden /> Type instead
          </button>
        )}
      </div>

      {typing && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            say(input.current?.value ?? draft); // the live value, in case a dictation tool typed without an event
          }}
        >
          <label htmlFor="chirag-home-answer" className="sr-only">
            Your answer to {BRAND.companion}
          </label>
          <input
            id="chirag-home-answer"
            ref={input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={1000}
            autoComplete="off"
            placeholder="Type what you want to learn"
            className="h-12 min-w-0 flex-1 rounded-xl border border-white/20 bg-white px-3 text-base text-brand-text placeholder:text-brand-muted focus:outline-none focus:ring-2 focus:ring-brand-cyan"
          />
          <button type="submit" disabled={busy || !draft.trim()} className={`${bigBtn} !flex-none bg-brand-blue px-3 text-white disabled:opacity-60`} aria-label={`Send to ${BRAND.companion}`}>
            <Send size={16} aria-hidden /> Send
          </button>
        </form>
      )}
      {c.lifecycle === "reviewing" && words && (
        <div className="mt-2 flex items-center justify-between gap-2 text-sm text-white/80">
          <span>Is this right? Fix it if needed, then send.</span>
          {c.micSupported && (
            <button
              type="button"
              className={chipOff}
              onClick={() => {
                setDraft("");
                c.discardReview?.();
                c.talk();
              }}
            >
              Try again
            </button>
          )}
        </div>
      )}

      {subject && options.length === 0 ? (
        <div className="mt-2" role="group" aria-labelledby="welcome-which">
          <div className="flex items-center justify-between">
            <p id="welcome-which" className="text-sm font-semibold">
              Which one shall we open?
            </p>
            <button
              type="button"
              className={iconBtn}
              aria-label="Back to subjects"
              onClick={() => {
                setSubject(null);
                setFocus({ to: "panel" });
              }}
            >
              <X size={16} aria-hidden />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {choices.map((t) => (
              <button type="button" key={t.id} className={`${chipOff} text-left`} onClick={() => say(`Take me to ${t.title}`)} disabled={busy}>
                {t.title}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <ul className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 py-1 lg:flex-wrap lg:overflow-visible" aria-label="Quick start">
          {CHIPS.map((x) => (
            <li key={x.label}>
              <button
                type="button"
                className={`${chipOff} whitespace-nowrap`}
                disabled={busy}
                onClick={() => {
                  if (!x.prefix) return say("I want to learn about ancient Egypt");
                  openPanel();
                  setSubject(x.prefix);
                  setFocus({ to: "panel" });
                }}
              >
                {x.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      {c.handsFree && (
        <p className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-rose-900 px-3 text-sm">
          Hands-free is on: {BRAND.companion} listens after each reply.
          <button type="button" className="min-h-[44px] shrink-0 font-semibold underline" onClick={() => c.setHandsFree(false)}>
            Turn off
          </button>
        </p>
      )}

      <div className={`mt-2 ${more ? "" : "hidden lg:block"}`}>
        <label className="flex items-center gap-2 text-sm text-white/85">
          Language
          <select
            className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-white/20 bg-brand-deep px-2 text-sm text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Parameters<typeof setLanguage>[0])}
          >
            <LanguageOption id="auto" label="Auto-detect" short="beta" />
            {HOME_LANGUAGES.map((l) => (
              <LanguageOption key={l.id} id={l.id} label={l.label} short={l.short} />
            ))}
          </select>
        </label>
      </div>
      {more && (
        <div className="mt-2 space-y-2 text-sm text-white/80">
          <ol className="max-h-40 space-y-1.5 overflow-y-auto" aria-label={`Conversation with ${BRAND.companion} (captions)`}>
            {turns.length === 0 && <li>Everything said here is also written here.</li>}
            {turns.map((t) => (
              <li key={t.id} className={`w-fit max-w-[90%] rounded-xl px-3 py-1.5 text-white ${t.who === "you" ? "ml-auto bg-brand-blue" : "bg-white/10"}`}>
                <span className="sr-only">{t.who === "you" ? "You" : BRAND.companion}: </span>
                {t.text}
              </li>
            ))}
          </ol>
          {c.micSupported && (
            <label className="flex min-h-[44px] items-center gap-2">
              <input type="checkbox" checked={c.handsFree} onChange={(e) => c.setHandsFree(e.target.checked)} /> Hands-free: keep listening after each reply
            </label>
          )}
          <p>
            {c.micSupported
              ? "Your browser turns speech into text; some browsers send the audio to their own service. This site stores no audio."
              : "This browser has no speech recognition. Type, or dictate into the box with your own tool."}{" "}
            Your words go to this site's server, and general questions may go to an AI service if one is switched on. Never share personal details.
          </p>
        </div>
      )}
      <p className="mt-1.5 text-xs text-white/75">The microphone starts only when you press Talk.</p>
    </section>
  );
}

function LanguageOption({ id, label, short }: { id: string; label: string; short: string }) {
  return <option value={id}>{label + (short ? ` (${short})` : "")}</option>;
}
