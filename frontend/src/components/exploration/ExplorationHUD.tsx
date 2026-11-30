/** On-screen layer for every walkable world: entry card, reticle, prompt, compass, pause menu, inspection panel, touch. */
import { Accessibility, DoorOpen, Footprints, Gauge, Hand, Keyboard, Mouse, Pause, Play, RotateCcw, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { isTouchDevice, isTyping, lockControl, playerLive, QUALITY, touchInput, useExploration, type Quality } from "../../features/exploration/explorationStore";
import { radToHeading, type WorldDef, type WorldInteractable } from "../../features/exploration/types";
import { isTourActive, useTour } from "../../features/tours/tourStore";
import { speak } from "../../features/voice/speech";

export interface HudProps {
  def: WorldDef;
  interactables: WorldInteractable[];
  /** Content of the inspection panel for the object being inspected. */
  inspect?: (id: string) => ReactNode;
  objective?: { pos: [number, number, number]; label: string } | null;
  visited?: Set<string>;
  /** Optional extra block in the pause menu (map, overlays). */
  map?: ReactNode;
}

const TUTORIAL_KEY = "seekhscape.tutorial.v1";

function Controls() {
  const touch = isTouchDevice();
  const rows: [string, string][] = touch
    ? [["Left pad", "walk"], ["Drag right side", "look around"], ["Hand button", "interact"], ["Pause button", "menu, places and settings"]]
    : [["W A S D / arrows", "walk"], ["Mouse", "look (or drag if the mouse is not captured)"], ["Shift", "walk faster"], ["E or click", "interact / close"], ["T", "talk to Chirag (releases the mouse)"], ["R", "return to the start"], ["Esc", "release the mouse and pause"]];
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt>
            <kbd className="rounded border border-white/20 bg-white/10 px-1.5 py-0.5 font-mono text-xs">{k}</kbd>
          </dt>
          <dd className="text-ink-400">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Compass({ objective }: { objective?: HudProps["objective"] }) {
  const strip = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 60) return;
      last = t;
      const h = radToHeading(playerLive.yaw);
      if (strip.current) strip.current.style.transform = `translateX(${-h * 1.2}px)`;
      if (objective && mark.current && text.current) {
        const dx = objective.pos[0] - playerLive.x;
        const dz = objective.pos[2] - playerLive.z;
        const bearing = (Math.atan2(dx, -dz) * 180) / Math.PI;
        const rel = ((bearing - h + 540) % 360) - 180;
        mark.current.style.transform = `translateX(${Math.max(-88, Math.min(88, rel * 1.2))}px)`;
        text.current.textContent = `${objective.label} · ${Math.round(Math.hypot(dx, dz))} m${Math.abs(rel) > 100 ? " (behind you)" : ""}`;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [objective]);
  const marks = [];
  for (let d = -360; d <= 720; d += 45) marks.push(d);
  return (
    <div className="pointer-events-none absolute left-1/2 top-2 z-10 hidden -translate-x-1/2 flex-col items-center sm:flex" aria-hidden>
      <div className="relative h-6 w-48 overflow-hidden rounded-full bg-ink-950/60 [mask-image:linear-gradient(90deg,transparent,#000_25%,#000_75%,transparent)]">
        <div ref={strip} className="absolute left-1/2 top-0 h-full">
          {marks.map((d) => (
            <span key={d} className="absolute top-1 -translate-x-1/2 text-[11px] font-semibold text-warm" style={{ left: d * 1.2 }}>
              {["N", "NE", "E", "SE", "S", "SW", "W", "NW"][(((d / 45) % 8) + 8) % 8]}
            </span>
          ))}
        </div>
        <div className="absolute left-1/2 top-0 h-full w-px bg-world2" />
      </div>
      {objective && (
        <>
          <div ref={mark} className="h-0 w-0 border-x-[6px] border-b-[8px] border-x-transparent border-b-amber-300" />
          <span ref={text} className="rounded bg-ink-950/60 px-2 py-0.5 text-[11px] text-warm" />
        </>
      )}
    </div>
  );
}

function Joystick() {
  const [knob, setKnob] = useState<[number, number]>([0, 0]);
  const base = useRef<HTMLDivElement>(null);
  const id = useRef<number | null>(null);
  const move = (e: React.PointerEvent) => {
    if (id.current !== e.pointerId || !base.current) return;
    const r = base.current.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / (r.width / 2);
    let y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    touchInput.x = Math.abs(x) < 0.12 ? 0 : x;
    touchInput.y = Math.abs(y) < 0.12 ? 0 : -y;
    setKnob([x, y]);
  };
  const end = (e: React.PointerEvent) => {
    if (id.current !== e.pointerId) return;
    id.current = null;
    touchInput.x = touchInput.y = 0;
    setKnob([0, 0]);
  };
  useEffect(() => () => void ((touchInput.x = 0), (touchInput.y = 0)), []);
  return (
    <div
      ref={base}
      role="img"
      aria-label="Movement pad"
      className="pointer-events-auto absolute bottom-32 left-4 z-10 h-28 w-28 touch-none rounded-full border-2 border-white/30 bg-ink-950/40"
      onPointerDown={(e) => {
        id.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="absolute left-1/2 top-1/2 h-12 w-12 rounded-full bg-white/60" style={{ transform: `translate(calc(-50% + ${knob[0] * 36}px), calc(-50% + ${knob[1] * 36}px))` }} />
    </div>
  );
}

export function ExplorationHUD({ def, interactables, inspect, objective, visited, map }: HudProps) {
  const s = useExploration();
  const focused = interactables.find((i) => i.id === s.focusedId && !i.disabled);
  const touch = isTouchDevice();
  const [tutorial, setTutorial] = useState(() => {
    try {
      return localStorage.getItem(TUTORIAL_KEY) !== "done";
    } catch {
      return true;
    }
  });
  const touring = useTour((t) => isTourActive(t.status));
  const panelRef = useRef<HTMLElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const inspecting = s.inspectingId ? interactables.find((i) => i.id === s.inspectingId) : null;

  useEffect(() => {
    if (s.closeUp) lockControl.release();
  }, [s.closeUp]);
  useEffect(() => {
    if (s.inspectingId) {
      lockControl.release();
      panelRef.current?.focus();
    }
  }, [s.inspectingId]);

  // Closing a panel or the menu removes the focused button: give keyboard users a place to continue from.
  const pauseRef = useRef<HTMLButtonElement>(null);
  const overlayOpen = Boolean(s.inspectingId) || s.mode !== "explore";
  const hadOverlay = useRef(overlayOpen);
  useEffect(() => {
    const closed = hadOverlay.current && !overlayOpen;
    hadOverlay.current = overlayOpen;
    if (!closed) return;
    const restore = () => (document.activeElement === document.body || !document.activeElement) && pauseRef.current?.focus({ preventScroll: true });
    restore();
    const t = setTimeout(restore, 120); // a quick Escape can arrive before the panel has taken focus
    return () => clearTimeout(t);
  }, [overlayOpen]);

  const start = (mouseLock: boolean) => {
    s.setPref({ mouseLock });
    lockControl.request();
    s.setMode("explore");
    speak(def.intro);
  };
  // Handled here as well as in the player controller, which does not exist until the 3D model has loaded.
  const inspectingId = s.inspectingId;
  useEffect(() => {
    if (!inspectingId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Escape" || isTyping(e.target)) return;
      e.stopImmediatePropagation();
      useExploration.getState().inspect(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [inspectingId]);

  const finishTutorial = () => {
    setTutorial(false);
    try {
      localStorage.setItem(TUTORIAL_KEY, "done");
    } catch {
      /* optional */
    }
  };
  const goTo = (pos: [number, number, number], yaw: number, label: string, pitch = 0) => {
    s.goTo(pos, yaw, pitch);
    s.inspect(null);
    s.setMode("explore");
    s.say(`Moved to: ${label}`);
  };

  const places = (
    <div className="flex flex-col gap-3 text-sm">
      <div>
        <p className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-ink-400">
          <Footprints size={12} aria-hidden /> Guided stops
        </p>
        <div className="flex flex-wrap gap-1">
          {def.waypoints.map((w) => (
            <button key={w.id} className="chip chip-off" onClick={() => goTo(w.pos, w.yaw, w.label, w.pitch)}>
              {w.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-ink-400">
          <Accessibility size={12} aria-hidden /> Objects (keyboard and screen-reader access)
        </p>
        <ul className="grid max-h-40 gap-1 overflow-y-auto sm:grid-cols-2">
          {interactables
            .filter((i) => !i.disabled)
            .map((i) => (
              <li key={i.id}>
                <button
                  className="w-full rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-left text-xs hover:bg-white/10"
                  onClick={() => {
                    s.setMode("explore");
                    i.onInteract();
                  }}
                >
                  {visited?.has(i.id) ? "✓ " : ""}
                  {i.prompt}
                </button>
              </li>
            ))}
        </ul>
      </div>
    </div>
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-10 text-warm" data-testid="exploration-hud">
      {/* look area for touch (right side) */}
      {touch && s.mode === "explore" && !s.inspectingId && !s.closeUp && (
        <>
          <Joystick />
          <button
            className="pointer-events-auto absolute bottom-36 right-5 grid h-16 w-16 place-items-center rounded-full border-2 border-white/30 bg-ink-950/60 disabled:opacity-40"
            disabled={!focused}
            onClick={() => lockControl.interact()}
            aria-label={focused ? focused.prompt : "Nothing to interact with here"}
          >
            <Hand size={28} aria-hidden />
          </button>
        </>
      )}

      {s.mode === "explore" && (
        <>
          <Compass objective={objective} />
          {!s.inspectingId && !s.closeUp && <div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/90 ring-1 ring-black/50" aria-hidden />}
          <div className="absolute inset-x-0 top-[56%] flex flex-col items-center gap-2" aria-live="polite">
            {focused && !s.inspectingId && !s.closeUp && (
              <p className="flex items-center gap-2 rounded-xl border border-amber-200/40 bg-ink-950/85 px-3 py-2 text-sm font-semibold shadow-xl">
                {touch ? <Hand size={16} aria-hidden /> : <kbd className="rounded bg-amber-300 px-1.5 text-xs font-bold text-ink-950">E</kbd>}
                {focused.prompt}
              </p>
            )}
            {s.notice && <p className="rounded-xl bg-ink-950/85 px-3 py-2 text-sm">{s.notice}</p>}
          </div>
          <button ref={pauseRef} className="pointer-events-auto absolute right-3 top-14 z-20 grid h-9 w-9 place-items-center rounded-lg bg-ink-950/70 hover:bg-ink-950 lg:top-auto lg:bottom-28" onClick={() => (lockControl.release(), s.setMode("pause"))} aria-label="Pause: controls, places and settings">
            <Pause size={18} aria-hidden />
          </button>
          {s.closeUp && (
            <button className="btn-world pointer-events-auto absolute bottom-28 left-1/2 -translate-x-1/2" onClick={() => (useExploration.setState({ closeUp: false }), s.mouseLock && lockControl.request())}>
              Step back from the bench (E)
            </button>
          )}
          {tutorial && !touring && !s.closeUp && !s.inspectingId && (
            <div className="pointer-events-auto absolute bottom-48 left-1/2 max-h-[calc(100%-13rem)] w-[min(92vw,420px)] -translate-x-1/2 overflow-y-auto rounded-xl border border-white/10 bg-ink-950/85 p-3 shadow-xl">
              <Controls />
              <button className="btn-shell mt-2 px-2 py-1 text-xs" onClick={finishTutorial}>
                Got it, hide this
              </button>
            </div>
          )}
        </>
      )}

      {s.mode === "intro" && (
        <div className="pointer-events-auto absolute inset-0 grid place-items-center overflow-y-auto bg-ink-950/45 p-4 pb-28">
          <section className="drawer w-full max-w-lg p-5" role="dialog" aria-labelledby="intro-title">
            <h2 id="intro-title" className="font-display text-2xl text-warm">{def.title}</h2>
            <p className="mt-2 text-sm text-warm/90">{def.intro}</p>
            <p className="mt-2 text-xs text-ink-400">{def.scaleNote}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button ref={startRef} className="btn-world px-4 py-3 text-base" onClick={() => start(true)} autoFocus>
                <Play size={18} aria-hidden /> Start exploring
              </button>
              {!touch && (
                <button className="btn-shell" onClick={() => start(false)} title="The mouse stays free; drag to look around">
                  <Mouse size={16} aria-hidden /> Explore without capturing the mouse
                </button>
              )}
            </div>
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-semibold">
                <Keyboard size={14} className="mr-1 inline" aria-hidden /> Controls
              </summary>
              <div className="mt-2">
                <Controls />
              </div>
            </details>
          </section>
        </div>
      )}

      {s.mode === "pause" && (
        <div className="pointer-events-auto absolute inset-0 grid place-items-center overflow-y-auto bg-ink-950/60 p-4 pb-28">
          <section className="drawer flex max-h-full w-full max-w-2xl flex-col gap-4 overflow-y-auto p-5" role="dialog" aria-labelledby="pause-title">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="pause-title" className="flex-1 font-display text-xl">Paused: {def.title}</h2>
              <button className="btn-world" onClick={() => lockControl.request()} autoFocus>
                <Play size={16} aria-hidden /> Resume exploring
              </button>
              <button className="btn-shell" onClick={() => goTo(def.spawn.pos, def.spawn.yaw, "safe starting point")}>
                <RotateCcw size={16} aria-hidden /> Return to safe start
              </button>
            </div>
            {map}
            {places}
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="flex items-center gap-1 text-xs text-ink-400">
                  <Gauge size={12} aria-hidden /> Graphics quality
                </span>
                <select className="rounded border border-white/15 bg-ink-800 px-2 py-1" value={s.quality} onChange={(e) => s.setPref({ quality: e.target.value as Quality })}>
                  {(Object.keys(QUALITY) as Quality[]).map((q) => (
                    <option key={q} value={q}>{QUALITY[q].label}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-xs text-ink-400">
                Look sensitivity
                <input type="range" min={0.3} max={2.5} step={0.1} value={s.sensitivity} onChange={(e) => s.setPref({ sensitivity: Number(e.target.value) })} />
              </label>
              <label className="flex flex-col gap-1 text-xs text-ink-400">
                Walking speed
                <input type="range" min={0.5} max={2} step={0.1} value={s.speed} onChange={(e) => s.setPref({ speed: Number(e.target.value) })} />
              </label>
              <div className="flex flex-col gap-1">
                {!touch && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={s.mouseLock} onChange={(e) => s.setPref({ mouseLock: e.target.checked })} /> Capture the mouse
                  </label>
                )}
                {def.thirdPerson && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={s.thirdPerson} onChange={(e) => s.setPref({ thirdPerson: e.target.checked })} /> Third-person view (V)
                  </label>
                )}
              </div>
            </div>
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold">Controls</summary>
              <div className="mt-2">
                <Controls />
              </div>
            </details>
            <p className="text-xs text-ink-400">{def.scaleNote}</p>
          </section>
        </div>
      )}

      {inspecting && s.mode === "explore" && (
        <aside
          ref={panelRef}
          tabIndex={-1}
          aria-label={inspecting.title}
          className="drawer pointer-events-auto absolute left-1/2 top-14 z-20 flex max-h-[calc(100%-11rem)] w-[min(94vw,440px)] -translate-x-1/2 flex-col outline-none lg:left-auto lg:right-4 lg:translate-x-0"
        >
          <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
            <DoorOpen size={16} className="text-world2" aria-hidden />
            <h2 className="flex-1 font-display text-base">{inspecting.title}</h2>
            <button className="tool-btn h-8 w-8" onClick={() => (s.inspect(null), s.mouseLock && lockControl.request())} aria-label="Close and continue exploring">
              <X size={16} aria-hidden />
            </button>
          </div>
          <div className="flex flex-col gap-3 overflow-y-auto p-3">{inspect?.(inspecting.id)}</div>
          <p className="border-t border-white/10 px-3 py-1.5 text-[11px] text-ink-400">{touch ? "Close to continue exploring." : "E, Esc or X closes. T talks to Chirag about this."}</p>
        </aside>
      )}
    </div>
  );
}
