/**
 * The single voice dock for the whole product (mounted once in AppRouter).
 * Voice-first and small: a caption line and one pill with Chirag, what is happening, Talk, the typing field and an
 * overflow. The microphone is the shared recogniser (features/voice/recogniser.ts): a finished, confident sentence
 * is sent by itself; typing keeps its Send button. Elsewhere (hubs) it is a "Talk to Chirag" button that opens the
 * same dock, and on the home page it steps aside for the welcome panel.
 */
import { AlertCircle, Bot, Check, ChevronDown, ChevronUp, Mic, Send, Square, X } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useInRouterContext, useLocation } from "react-router-dom";
import { BRAND } from "../../config/brand";
import { useHomePanel } from "../../features/voice/homePanel";
import { languageInfo } from "../../features/voice/languages";
import { setHandsFree, stopListening, talk } from "../../features/voice/recogniser";
import { stopSpeaking, ttsSupported, useSpeechStore } from "../../features/voice/speech";
import { useVoiceConfig } from "../../features/voice/voiceConfig";
import { useVoiceControls } from "../../features/voice/voiceControls";
import { MIC_STATES } from "../../features/voice/voiceMachine";
import { currentQuestion, placeChanged, useVoice } from "../../features/voice/voiceSession";
import { VoiceOptionsPanel } from "./VoiceOptionsPanel";

const DOT: Record<string, string> = { listening: "bg-rose-500", requesting_permission: "bg-amber-400", transcribing: "bg-amber-400", understanding: "bg-amber-400", thinking: "bg-amber-400", speaking: "bg-sky-400", error: "bg-red-500" };
/** After a mouse click the keyboard belongs to the world again: Space must not press this button a second time. */
const giveBack = (e: MouseEvent<HTMLElement>) => e.detail > 0 && e.currentTarget.blur();

/** Notices every change of address, including ?place= and ?site= inside one page. */
function RouteWatcher() {
  const { pathname, search } = useLocation();
  const where = `${pathname}${search}`;
  const previous = useRef(where);
  useEffect(() => {
    if (previous.current !== where) placeChanged();
    previous.current = where;
  }, [where]);
  return null;
}

export function SharedVoiceDock() {
  const routed = useInRouterContext();
  return (
    <>
      {routed && <RouteWatcher />}
      <Dock />
    </>
  );
}

function Dock() {
  const s = useVoice();
  const v = useVoiceControls();
  const ensure = useVoiceConfig((c) => c.ensure);
  const { speaking, muted, missingVoice } = useSpeechStore();
  const home = useHomePanel((h) => h.present);
  const [globalOpen, setGlobalOpen] = useState(false);
  const [inserted, setInserted] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const inWorld = s.session !== null;
  const standIn = home && !inWorld; // the home page's welcome panel is the conversation
  const visible = !standIn && (inWorld || globalOpen);
  const open = s.dockOpen;

  useEffect(() => {
    if (visible || standIn) ensure();
  }, [visible, standIn, ensure]);
  const silent = !visible && !standIn;
  useEffect(() => {
    if (silent) stopSpeaking();
  }, [silent]);
  useEffect(() => {
    if (s.focusToken > 0) field.current?.focus();
  }, [s.focusToken]);

  const question = currentQuestion(s);
  // Whatever came last is shown: a new question, or Chirag's newest line. With the sound off the caption is the only place
  // where the result of a command appears, so a standing question must not hide it.
  const last = s.turns.filter((t) => t.who === "chirag").at(-1);
  const lastId = last?.id ?? 0;
  const [asked, setAsked] = useState({ question, after: lastId, seen: lastId, at: 0 });
  // A line said just before the question changed (a panel closed by command) is the newer news of the two.
  if (asked.question !== question) setAsked({ ...asked, question, after: question !== s.followUp && Date.now() - asked.at < 1500 ? asked.after : lastId, seen: lastId, at: 0 });
  else if (asked.seen !== lastId) setAsked({ ...asked, seen: lastId, after: asked.seen, at: Date.now() });
  const newest = lastId > asked.after ? last!.text : null;
  const caption = s.clarification ?? (speaking ? (v.caption ?? question) : (newest ?? question ?? v.caption));
  // Read out by a screen reader only when Chirag's own voice will not read it.
  const unspoken = muted || missingVoice !== null || !ttsSupported();
  const live = (
    <p className="sr-only" role="status" aria-live="polite">
      {v.status}
      {v.handsFree && ". Hands-free is on"}
      {v.notice ? `. ${v.notice}` : inserted ? ". New text added" : ""}
      {unspoken && caption ? `. ${BRAND.companion}: ${caption}` : ""}
    </p>
  );
  if (standIn) return live;
  if (!visible)
    return (
      <button
        className="fixed bottom-4 right-4 z-50 inline-flex min-h-[48px] items-center gap-2 rounded-full bg-brand-blue px-5 text-sm font-semibold text-white shadow-lift transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
        onClick={() => setGlobalOpen(true)}
        aria-label="Talk to Chirag"
      >
        <Mic size={18} aria-hidden /> Talk to {BRAND.companion}
      </button>
    );

  const tutorBusy = Boolean(s.session?.busy);
  const waiting = s.phase === "thinking" || s.phase === "understanding";
  const busy = waiting || tutorBusy;
  const error = s.session?.error ?? s.error;
  const micOn = MIC_STATES.includes(s.phase);
  const noVoice = missingVoice && languageInfo(missingVoice as "hi")?.english;
  const submit = () => {
    setInserted(false);
    // Read the live DOM value too, in case a dictation tool inserted text without a React event.
    s.submit(field.current?.value ?? s.text, s.review || s.inputMethod !== "browser_speech" ? {} : { method: "typed" });
  };
  const choose = (text: string) => s.submit(text, { method: "typed" });
  const setOpen = (now: boolean) => {
    useVoice.setState({ dockOpen: now });
    if (!now) toggle.current?.focus({ preventScroll: true });
  };

  return (
    <section
      aria-label="Voice dock: talk with Chirag by voice or typing"
      className={`pointer-events-none fixed z-50 flex sm:p-3 ${inWorld ? "inset-x-0 bottom-0 justify-center" : "bottom-0 right-0 w-full justify-end sm:w-auto"}`}
    >
      {live}
      <div className={`drawer pointer-events-auto w-full !bg-ink-950/95 max-sm:!rounded-b-none max-sm:border-b-0 ${inWorld ? "sm:max-w-[600px]" : "sm:w-[440px]"}`} style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {open && <VoiceOptionsPanel inWorld={inWorld} field={field} onClose={() => setOpen(false)} />}

        {/* one caption: what is being heard, or Chirag's latest line */}
        <div className="px-3 pt-1.5 text-sm text-warm" data-testid="voice-caption">
          {micOn && v.heard ? (
            <p className="max-h-20 overflow-y-auto">
              <span className="font-semibold text-emerald-300">You: </span>
              {v.heard}
            </p>
          ) : (
            // a long reply is never cut: it scrolls, with the keyboard too
            // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
            <p key={caption} tabIndex={0} className="max-h-20 overflow-y-auto rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-world2">
              <span className="font-semibold text-world2">{BRAND.companion}{(s.clarification || question) && caption === (s.clarification ?? question) ? " asks" : ""}: </span>
              <span>{caption ?? (inWorld ? "Explore, then tell me what you found." : "Ask me anything, or say \"take me inside the Great Pyramid\".")}</span>
            </p>
          )}
          {s.review && <p className="text-xs text-amber-200">I heard this, but I am not sure. Correct it and send, or try again.</p>}
          {noVoice && <p className="text-xs text-amber-200">No {noVoice} voice is installed on this device, so this reply is shown as a caption.</p>}
        </div>

        {/* confirmations, clarifications, "send as answer" */}
        {(s.pendingAction || s.options.length > 0 || s.answerInstead || s.review) && (
          <div className="flex flex-wrap gap-1.5 px-3 pt-1.5">
            {s.review && (
              <>
                <button className="chip chip-off min-h-[44px] px-3" onClick={talk} aria-label="Try again: clear and listen again">
                  <Mic size={13} aria-hidden /> Try again
                </button>
                <button className="chip chip-off min-h-[44px] px-3" onClick={s.discard}>
                  Discard
                </button>
              </>
            )}
            {s.pendingAction && !s.pendingAction.missing && (
              <>
                <button className="chip chip-on min-h-[44px] px-3" onClick={() => choose("yes")}>
                  <Check size={13} aria-hidden /> Yes
                </button>
                <button className="chip chip-off min-h-[44px] px-3" onClick={() => choose("no")}>
                  No
                </button>
              </>
            )}
            {s.pendingAction?.missing && (
              <button className="chip chip-off min-h-[44px] px-3" onClick={s.cancelPending}>
                <X size={13} aria-hidden /> Cancel this action
              </button>
            )}
            {s.options.map((o) => (
              <button key={o.topic_id} className="chip chip-off min-h-[44px] px-3" onClick={() => choose(`Take me to ${o.title}`)}>
                {o.title}
              </button>
            ))}
            {s.answerInstead && (
              <button className="chip chip-off min-h-[44px] px-3" onClick={s.sendAsAnswer} title="Send what you said to the mission's tutor as your explanation">
                Send that as my answer instead
              </button>
            )}
          </div>
        )}

        {/* the pill */}
        <div className="flex items-end gap-1.5 p-2">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-full bg-world text-white max-[359px]:hidden ${speaking || busy ? "ring-2 ring-world2" : ""}`} aria-hidden>
            <Bot size={20} />
          </span>
          {v.micSupported && (
            <button
              type="button"
              className={`inline-flex h-11 min-w-[44px] shrink-0 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold text-white shadow transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-50 motion-reduce:transition-none ${micOn ? "bg-rose-600" : "bg-world hover:brightness-110"}`}
              onClick={(e) => (giveBack(e), micOn ? stopListening() : talk())}
              disabled={tutorBusy}
              aria-label={micOn ? "Stop listening" : "Talk to Chirag"}
            >
              {micOn ? <Square size={16} aria-hidden /> : <Mic size={18} aria-hidden />}
              <span className="hidden sm:inline">{micOn ? "Stop" : "Talk"}</span>
            </button>
          )}
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate px-1 text-[11px] font-semibold leading-4 text-ink-400" aria-hidden>
              <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[v.lifecycle] ?? "bg-emerald-400"} ${v.lifecycle === "listening" ? "animate-pulse motion-reduce:animate-none" : ""}`} /> <span className="truncate">{v.status}</span>
            </p>
            <label htmlFor="chirag-answer" className="sr-only">
              Your answer to Chirag
            </label>
            <textarea
              id="chirag-answer"
              ref={field}
              rows={1}
              value={s.text}
              disabled={busy && !s.text}
              onChange={(e) => {
                // A large single insertion (dictation or paste) is flagged for review. The source is not claimed.
                const big = e.target.value.length - s.text.length > 15;
                setInserted(big ? true : inserted && e.target.value !== "");
                s.setText(e.target.value, big ? "wispr_desktop" : s.review ? undefined : s.inputMethod === "wispr_desktop" && s.text ? undefined : "typed");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  submit();
                } else if (e.key === "Escape") field.current?.blur();
              }}
              placeholder={v.micSupported ? "Type" : "Type, or dictate"}
              title="Type here, or click and dictate with your Wispr Flow desktop shortcut"
              maxLength={1000}
              className={`block w-full resize-none rounded-lg border border-white/15 bg-white/95 px-3 py-2.5 text-sm leading-5 text-slate-900 focus:outline-none focus:ring-2 focus:ring-world2 ${s.text ? "max-h-28 min-h-[44px]" : "h-11 overflow-hidden"}`}
            />
          </div>
          {waiting && (
            <button type="button" className="btn-shell h-11 shrink-0" onClick={s.cancel}>
              Cancel
            </button>
          )}
          {speaking && (
            <button type="button" className="tool-btn h-11 w-11 shrink-0" onClick={(e) => (giveBack(e), stopSpeaking())} aria-label="Stop Chirag speaking">
              <Square size={16} aria-hidden />
            </button>
          )}
          {(s.text.trim() || busy) && !micOn && (
            <button type="button" className="btn-world h-11 min-w-[44px] shrink-0 justify-center" onClick={submit} disabled={busy || !s.text.trim()} aria-label={busy ? "Chirag is thinking" : "Send to Chirag"}>
              <Send size={15} aria-hidden />
            </button>
          )}
          {v.handsFree && (
            <button type="button" className="inline-flex h-11 shrink-0 items-center gap-1 rounded-full border border-rose-400 bg-rose-950 px-3 text-xs font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={() => (setHandsFree(false), stopListening())} aria-label="Hands-free is on. Stop hands-free">
              <span className="h-2 w-2 rounded-full bg-rose-500" aria-hidden /> <span className="hidden sm:inline">Hands-free</span> <Square size={12} aria-hidden />
            </button>
          )}
          <button ref={toggle} type="button" className="tool-btn h-11 w-11 shrink-0" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Hide conversation and voice options" : "Show conversation and voice options"}>
            {open ? <ChevronDown size={18} aria-hidden /> : <ChevronUp size={18} aria-hidden />}
          </button>
          {!inWorld && (
            <button type="button" className="tool-btn h-11 w-11 shrink-0" onClick={() => (setGlobalOpen(false), setHandsFree(false), v.cancel())} aria-label="Close the voice dock">
              <X size={16} aria-hidden />
            </button>
          )}
        </div>
        {(error || v.error || inserted || v.notice) && (
          <p className="flex items-center gap-1 px-3 pb-2 text-xs text-amber-200" role={error || v.error ? "alert" : undefined}>
            <AlertCircle size={13} className="shrink-0" aria-hidden />
            {error ? (s.text ? `${error.replace(/ Your words are safe.*$/, "")} Your words are safe: try again in a moment.` : error) : v.error ?? (inserted ? "New text added. Review and edit it before sending." : v.notice)}
          </p>
        )}
      </div>
    </section>
  );
}
