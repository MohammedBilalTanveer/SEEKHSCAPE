/**
 * World-first layout shared by the learning worlds (not the original Electricity Lab).
 *  centre: full-bleed 3D scene; top strip: title, missions, progress, tools;
 *  left rail: collapsible mission/context drawer; right drawer: Chirag (collapsible);
 *  bottom: persistent voice dock. On small screens the scene sits on top and drawers stack below.
 */
import { ChevronLeft, ChevronRight, MessageSquareText, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { pageTitle } from "../../config/brand";
import { SpeechToggle } from "../platform/SpeechToggle";

export interface MissionTab {
  id: string;
  label: string;
  done?: boolean;
}

export interface WorldShellProps {
  world: "science" | "egypt" | "mohenjo-daro" | "dholavira" | "sanchi" | "geography";
  title: string;
  kicker: string;
  backTo: { to: string; label: string };
  missions?: MissionTab[];
  activeMission?: string;
  onMission?: (id: string) => void;
  progress?: { done: number; total: number };
  /** Small floating toolbar (scene-specific buttons). */
  toolbar?: ReactNode;
  scene: ReactNode;
  rail: ReactNode;
  companion: ReactNode;
  dock: ReactNode;
  /** Extra navigation (e.g. site switcher) shown in the top strip. */
  topExtra?: ReactNode;
}

export function WorldShell({ world, title, kicker, backTo, missions, activeMission, onMission, progress, toolbar, scene, rail, companion, dock, topExtra }: WorldShellProps) {
  const [railOpen, setRailOpen] = useState(true);
  const [chiragOpen, setChiragOpen] = useState(true);
  useEffect(() => {
    document.title = pageTitle(title);
  }, [title]);

  return (
    <div data-world={world} className="flex h-full flex-col bg-ink-950 text-warm">
      {/* top strip */}
      <header className="z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/10 bg-ink-900 px-3 py-2">
        <Link to={backTo.to} className="tool-btn" aria-label={`Back to ${backTo.label}`} title={`Back to ${backTo.label}`}>
          <ChevronLeft size={18} aria-hidden />
        </Link>
        <div className="min-w-0 leading-tight">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-world2">{kicker}</p>
          <h1 className="truncate font-display text-lg font-semibold text-warm">{title}</h1>
        </div>
        {topExtra}
        {missions && missions.length > 0 && (
          <nav aria-label="Missions" className="flex flex-1 flex-wrap gap-1">
            {missions.map((m, i) => (
              <button key={m.id} onClick={() => onMission?.(m.id)} aria-current={m.id === activeMission ? "step" : undefined} className={`chip ${m.id === activeMission ? "chip-on" : "chip-off"}`}>
                <span aria-hidden>{m.done ? "✓" : i + 1}</span> {m.label}
              </button>
            ))}
          </nav>
        )}
        <div className="ml-auto flex items-center gap-2">
          {progress && (
            <div className="hidden items-center gap-2 sm:flex" aria-label={`Exploration progress ${progress.done} of ${progress.total}`}>
              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-world transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
              </div>
              <span className="text-xs text-ink-400">
                {progress.done}/{progress.total}
              </span>
            </div>
          )}
          <div className="[&_button]:text-warm [&_button:hover]:bg-white/10">
            <SpeechToggle compact />
          </div>
        </div>
      </header>

      <div className="relative flex-1 overflow-y-auto lg:overflow-hidden">
        {/* scene */}
        <div className="relative h-[48vh] w-full lg:absolute lg:inset-0 lg:h-auto">{scene}</div>

        {/* floating scene toolbar */}
        {toolbar && (
          <div className="pointer-events-auto absolute left-1/2 top-3 z-20 hidden -translate-x-1/2 items-center gap-1 rounded-xl border border-white/10 bg-ink-900/90 p-1 shadow-xl lg:flex" role="toolbar" aria-label="Scene controls">
            {toolbar}
          </div>
        )}

        <div className="pointer-events-none relative z-10 flex flex-col gap-3 p-3 lg:absolute lg:inset-0 lg:bottom-[150px] lg:flex-row lg:items-start lg:justify-between">
          {/* left rail */}
          <div className={`pointer-events-auto flex w-full flex-col lg:max-h-full ${railOpen ? "lg:w-[340px]" : "lg:w-auto"}`}>
            {toolbar && <div className="drawer mb-3 flex flex-wrap gap-1 p-1 lg:hidden">{toolbar}</div>}
            {railOpen ? (
              <section className="drawer flex min-h-0 flex-col overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-400">Mission and context</span>
                  <button className="tool-btn hidden h-7 w-7 lg:grid" onClick={() => setRailOpen(false)} aria-label="Collapse mission panel">
                    <PanelLeftClose size={16} aria-hidden />
                  </button>
                </div>
                <div className="flex flex-col gap-3 overflow-y-auto p-3">{rail}</div>
              </section>
            ) : (
              <button className="drawer tool-btn h-10 w-10" onClick={() => setRailOpen(true)} aria-label="Open mission panel" title="Open mission panel">
                <PanelLeftOpen size={18} aria-hidden />
              </button>
            )}
          </div>

          {/* right companion drawer */}
          <div className={`pointer-events-auto flex w-full flex-col items-end lg:max-h-full ${chiragOpen ? "lg:w-[360px]" : "lg:w-auto"}`}>
            {chiragOpen ? (
              <section className="drawer flex w-full min-h-0 flex-col overflow-hidden" aria-label="Chirag, your learning companion">
                <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-ink-400">Chirag</span>
                  <button className="tool-btn hidden h-7 w-7 lg:grid" onClick={() => setChiragOpen(false)} aria-label="Collapse Chirag panel">
                    <ChevronRight size={16} aria-hidden />
                  </button>
                </div>
                <div className="flex flex-col gap-3 overflow-y-auto p-3">{companion}</div>
              </section>
            ) : (
              <button className="drawer flex items-center gap-2 px-3 py-2 text-sm font-semibold" onClick={() => setChiragOpen(true)} aria-label="Open Chirag panel">
                <MessageSquareText size={16} aria-hidden /> Chirag
              </button>
            )}
          </div>
        </div>

        {/* voice dock */}
        <div className="pointer-events-auto relative z-20 p-3 lg:absolute lg:inset-x-0 lg:bottom-0">{dock}</div>
      </div>
    </div>
  );
}
