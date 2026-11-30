/**
 * The live site's server runs on a free plan that sleeps. While it wakes up, a card explains the wait. It appears only when
 * the site uses a remote server and that server has not answered quickly; the learner can always go on without it.
 */
import { useEffect, useRef, useState } from "react";
import { apiUrl, IS_REMOTE_API } from "../../api/client";
import { ChiragAvatar } from "../home/ChiragAvatar";

const SHOW_AFTER_MS = 2500;
const RETRY_MS = 3000;
const USUAL_SECONDS = 50;

export function WakeUpCard({ remote = IS_REMOTE_API }: { remote?: boolean }) {
  const [state, setState] = useState<"checking" | "waking" | "ready" | "hidden">("checking");
  const [seconds, setSeconds] = useState(0);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!remote) return;
    let done = false;
    let retry: ReturnType<typeof setTimeout>;
    const abort = new AbortController();
    const show = setTimeout(() => !done && setState("waking"), SHOW_AFTER_MS);
    const check = () => {
      fetch(apiUrl("/health"), { signal: abort.signal, cache: "no-store" })
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          done = true;
          clearTimeout(show);
          setState((s) => (s === "waking" ? "ready" : "hidden"));
        })
        .catch(() => {
          if (!abort.signal.aborted) retry = setTimeout(check, RETRY_MS);
        });
    };
    check();
    return () => {
      abort.abort();
      clearTimeout(show);
      clearTimeout(retry);
    };
  }, [remote]);

  useEffect(() => {
    if (state === "ready") {
      const t = setTimeout(() => setState("hidden"), 1200);
      return () => clearTimeout(t);
    }
    if (state !== "waking") return;
    button.current?.focus();
    const tick = setInterval(() => setSeconds((s) => s + 1), 1000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setState("hidden");
    window.addEventListener("keydown", onKey);
    return () => {
      clearInterval(tick);
      window.removeEventListener("keydown", onKey);
    };
  }, [state]);

  if (!remote || state === "checking" || state === "hidden") return null;
  const ready = state === "ready";
  // Slows down as it nears the end and never claims to be finished before the server has answered.
  const percent = ready ? 100 : Math.round(95 * (1 - Math.exp((-2 * seconds) / USUAL_SECONDS)));
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm" data-testid="wake-up-card">
      <section role="dialog" aria-labelledby="wake-title" aria-describedby="wake-text" className="w-full max-w-md rounded-3xl border border-white/15 bg-[#0f1b36] p-7 text-center text-white shadow-2xl">
        <div className="mx-auto mb-3 flex h-24 w-24 animate-bounce items-center justify-center rounded-full bg-sky-400/10 motion-reduce:animate-none">
          <ChiragAvatar size={72} active />
        </div>
        <h2 id="wake-title" className="font-display text-2xl font-bold">{ready ? "Chirag is ready!" : "Waking up Chirag..."}</h2>
        <p id="wake-text" className="mt-2 text-sm leading-relaxed text-slate-200">
          {ready
            ? "Let's start exploring."
            : seconds < 75
              ? "Our server runs on a free plan and takes a nap when nobody is learning. Waking up usually takes under a minute. Please wait a few seconds."
              : "This is taking longer than usual. You can keep waiting, or continue now with the built-in lessons."}
        </p>
        <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Server waking up" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-300 transition-[width] duration-1000 ease-linear motion-reduce:transition-none" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-2 text-xs text-slate-300" aria-hidden>{ready ? "Connected" : `${seconds} s`}</p>
        {!ready && (
          <button ref={button} type="button" className="mt-4 min-h-[44px] rounded-full border border-white/30 px-6 text-sm font-semibold hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white" onClick={() => setState("hidden")}>
            Continue without waiting
          </button>
        )}
      </section>
    </div>
  );
}
