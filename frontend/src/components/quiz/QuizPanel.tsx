/**
 * The quiz card: non-modal, at the side of the world (a sheet above the voice dock on phones). A-D and 1-4 answer only
 * while focus is inside the card, so they never take the movement keys from the player. Focus moves to the heading only
 * when the learner used the card or a button; a quiz driven by voice leaves focus where it was.
 */
import { Check, ExternalLink, Lightbulb, Navigation, RotateCcw, Volume2, X } from "lucide-react";
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useExploration } from "../../features/exploration/explorationStore";
import { letter, useQuiz } from "../../features/quiz/quizStore";
import { useTour } from "../../features/tours/tourStore";
import { useVoice } from "../../features/voice/voiceSession";

const small = "btn-shell min-h-[36px] px-2.5 py-1 text-xs";
/** Only plain web links are ever rendered. */
const isWebLink = (url: string) => /^https?:\/\//i.test(url);

/** The card is mounted anew for every quiz, so the last token it acted on lives outside it. */
let seenToken = 0;

export function QuizPanel() {
  const s = useQuiz();
  const language = useVoice((v) => v.language);
  const waypoints = useExploration((e) => e.waypoints);
  const panel = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  const headingId = useId();
  const { question: q, result: r } = s;

  // A quiz opened with a button: remember it, so closing returns focus there.
  useEffect(() => {
    if (s.focusToken !== seenToken) {
      seenToken = s.focusToken;
      const from = document.activeElement;
      if (from && from !== document.body && !panel.current?.contains(from)) opener.current = from;
      heading.current?.focus({ preventScroll: true });
    }
  }, [s.focusToken]);

  // A new question or the final score: the heading, if the learner is working inside the card. The button that was used
  // may be gone already (focus then falls back to the body), so remember whether focus was inside.
  const inside = useRef(false);
  const screen = `${s.phase === "result" ? "question" : s.phase}:${q?.id ?? ""}`;
  useEffect(() => {
    if (inside.current) heading.current?.focus({ preventScroll: true });
  }, [screen]);
  const followFocus = (on: boolean) => {
    inside.current = on;
  };

  const close = () => {
    const back = opener.current;
    const hadFocus = inside.current;
    s.close();
    if (hadFocus && back instanceof HTMLElement && back.isConnected) back.focus({ preventScroll: true });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      return close();
    }
    if (!q || (s.phase !== "question" && s.phase !== "result")) return;
    const i = e.key.length === 1 ? ("abcd".indexOf(e.key.toLowerCase()) + 1 || "1234".indexOf(e.key) + 1) - 1 : -1;
    if (i < 0) return;
    // Inside the card these keys mean an option, never a step sideways, also after the question is answered.
    e.stopPropagation();
    e.preventDefault();
    if (!e.repeat && s.phase === "question" && q.options[i]) s.answer(q.options[i].id);
  };

  const waypoint = q?.object_id && s.phase === "result" ? waypoints.find((w) => w.id === q.object_id) : undefined;
  const status =
    s.phase === "loading" ? "Getting the questions..."
    : s.problem ? s.problem.message
    : s.phase === "finished" ? s.summary
    : s.phase === "result" && r ? `${r.correct ? "Correct." : `Not this time. The answer is ${letter(q?.options.findIndex((o) => o.id === r.correct_option_id) ?? 0)}.`} ${r.explanation}`
    : s.busy === "answer" ? "Checking your answer..."
    : s.hint ? `Hint: ${s.hint}`
    : q ? `Question ${s.number} of ${s.total}. ${q.text}`
    : "";

  const footer = (children: ReactNode) => <div className="sticky -bottom-3 -mx-3 mt-1 flex flex-wrap items-center gap-2 bg-ink-900 px-3 py-2">{children}</div>;

  return (
    <section
      ref={panel}
      aria-labelledby={headingId}
      data-testid="quiz-panel"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onFocus={() => followFocus(true)}
      onBlur={(e) => {
        // relatedTarget is null both when focus leaves for the page body and when the focused button disappears;
        // the first case is a click elsewhere, seen by the listener below.
        if (e.relatedTarget instanceof Node && !e.currentTarget.contains(e.relatedTarget)) followFocus(false);
      }}
      className="drawer !bg-ink-900/[0.97] fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+9.5rem)] z-[45] max-h-[44dvh] overflow-y-auto overscroll-contain p-3 text-sm focus:outline-none sm:inset-x-auto sm:bottom-auto sm:right-3 sm:top-28 sm:max-h-[calc(100dvh-18rem)] sm:w-[340px]"
    >
      <OutsidePress panel={panel} onOutside={() => followFocus(false)} />
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-world2">
            {s.mode === "MISSION_CHECK" ? "Mission check" : "Quick check"}
            {s.title ? `: ${s.title}` : ""}
          </p>
          {(s.phase === "question" || s.phase === "result") && (
            <p className="text-xs text-warm/80">
              Question {s.number} of {s.total} <span aria-hidden>·</span> Score {s.score}
            </p>
          )}
        </div>
        <button type="button" className="tool-btn h-8 w-8 shrink-0" onClick={close} aria-label="Close the quiz">
          <X size={16} aria-hidden />
        </button>
      </div>
      {(s.phase === "question" || s.phase === "result") && (
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden>
          <div className="h-full bg-world2" style={{ width: `${(s.answered / Math.max(1, s.total)) * 100}%` }} />
        </div>
      )}

      <h2 ref={heading} id={headingId} tabIndex={-1} lang="en" className="mt-2 rounded font-semibold leading-snug focus:outline-none focus-visible:ring-2 focus-visible:ring-world2">
        {s.phase === "finished" ? `Your score: ${s.score} of ${s.total}` : q ? q.text : s.phase === "failed" ? "The quiz could not start" : "Getting your quiz ready"}
      </h2>

      {language !== "en" && language !== "auto" && (
        <p className="mt-1 text-xs text-amber-200">The questions are reviewed in English only. No checked translation exists yet, so they are shown and read in English.</p>
      )}

      {q && (s.phase === "question" || s.phase === "result") && (
        <ol className="mt-2 flex flex-col gap-1.5" aria-label="Answers" lang="en">
          {q.options.map((o, i) => {
            const right = r?.correct_option_id === o.id;
            const mine = s.picked === o.id;
            const look = !r ? (mine ? "border-world2 bg-white/15" : "border-white/15 bg-white/5 hover:bg-white/10") : right ? "border-emerald-400 bg-emerald-400/15" : mine ? "border-amber-300 border-dashed bg-amber-300/10" : "border-white/10 bg-white/5 opacity-80";
            return (
              <li key={o.id}>
                <button
                  type="button"
                  className={`flex min-h-[40px] w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-world2 ${look}`}
                  aria-disabled={Boolean(r) || s.busy === "answer" || Boolean(s.picked)}
                  onClick={() => {
                    if (!r && !s.picked) s.answer(o.id);
                  }}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded bg-white/10 text-xs font-bold">{letter(i)}</span>
                  <span className="min-w-0 flex-1">{o.text}</span>
                  {r && right && (
                    <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-200">
                      <Check size={14} aria-hidden /> {mine ? "Your answer, correct" : "Correct answer"}
                    </span>
                  )}
                  {r && mine && !right && (
                    <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-amber-200">
                      <X size={14} aria-hidden /> Your answer
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {s.phase === "question" && s.hint && (
        <p className="mt-2 rounded-lg bg-white/5 p-2" lang="en">
          <span className="font-semibold text-world2">Hint: </span>
          {s.hint}
        </p>
      )}

      {s.phase === "result" && r && (
        <div className="mt-2" lang="en">
          <p>
            <span className="font-semibold">{r.correct ? "Correct. " : "Not this time. "}</span>
            {r.explanation}
          </p>
          {r.sources.length > 0 && (
            <p className="mt-1 text-xs text-warm/80">
              Source:{" "}
              {r.sources.map((src, i) => (
                <span key={src.id}>
                  {i > 0 && "; "}
                  {isWebLink(src.url) ? (
                    <a className="underline" href={src.url} target="_blank" rel="noopener noreferrer">
                      {src.title}, {src.publisher} <ExternalLink size={11} className="inline" aria-label="(opens in a new tab)" />
                    </a>
                  ) : (
                    `${src.title}, ${src.publisher}`
                  )}
                </span>
              ))}
            </p>
          )}
        </div>
      )}

      {s.phase === "finished" && (
        <div className="mt-1" lang="en">
          <p>{s.summary}</p>
          {s.revise.length > 0 && (
            <>
              <h3 className="mt-2 text-xs font-semibold text-world2">Worth revising</h3>
              <ul className="list-disc pl-5 text-xs">
                {s.revise.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </>
          )}
          <p className="mt-2 text-xs text-warm/80">Quizzes are practice. They do not change your missions.</p>
        </div>
      )}

      {s.problem && <p className="mt-2 rounded-lg border border-amber-300/40 p-2 text-amber-100">{s.problem.message}</p>}

      {footer(
        <>
          {s.problem?.retry && (
            <button type="button" className="btn-world min-h-[36px] px-3 py-1 text-xs" onClick={s.retry} disabled={s.busy !== null}>
              <RotateCcw size={14} aria-hidden /> {s.problem.retry === "restart" ? "Start again" : "Try again"}
            </button>
          )}
          {s.phase === "question" && (
            <>
              <button type="button" className={small} onClick={s.askHint} disabled={!q?.hint_available || s.busy === "answer"}>
                <Lightbulb size={14} aria-hidden /> Hint
              </button>
              <button type="button" className={small} onClick={s.repeat}>
                <Volume2 size={14} aria-hidden /> Read again
              </button>
              <button type="button" className={small} onClick={s.finish}>
                Finish
              </button>
            </>
          )}
          {s.phase === "result" && r && (
            <>
              <button type="button" className="btn-world min-h-[36px] px-3 py-1 text-xs" onClick={s.next}>
                {r.next ? "Next question" : "See my score"}
              </button>
              <button type="button" className={small} onClick={s.explain}>
                <Volume2 size={14} aria-hidden /> Explain
              </button>
              {waypoint && (
                <button type="button" className={small} onClick={() => useTour.getState().setTarget({ waypointId: waypoint.id, label: waypoint.label, pos: waypoint.pos })}>
                  <Navigation size={14} aria-hidden /> Guide me to it
                </button>
              )}
            </>
          )}
          {s.phase === "finished" && (
            <>
              <button type="button" className="btn-world min-h-[36px] px-3 py-1 text-xs" onClick={() => s.again(true)}>
                <RotateCcw size={14} aria-hidden /> Practise again
              </button>
              <button type="button" className={small} onClick={close}>
                Back to exploring
              </button>
            </>
          )}
        </>,
      )}
      {s.phase === "question" && <p className="mt-1 hidden text-[11px] text-warm/70 sm:block">Say the answer, click it, or press A to D while this card has focus.</p>}
      <p className="sr-only" role="status" aria-live="polite" lang="en">
        {status}
      </p>
    </section>
  );
}

/** A press outside the card means the learner has left it, even when nothing outside takes focus (the 3D canvas). */
function OutsidePress({ panel, onOutside }: { panel: React.RefObject<HTMLElement>; onOutside: () => void }) {
  const cb = useRef(onOutside);
  cb.current = onOutside;
  useEffect(() => {
    const down = (e: Event) => {
      if (e.target instanceof Node && e.target.isConnected && !panel.current?.contains(e.target)) cb.current();
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [panel]);
  return null;
}
