/**
 * The one world layout for Science, History, Egypt and Geography. The 3D world fills the screen; a slim top bar,
 * an objective chip with a collapsible mission panel, and a collapsible Chirag panel float over it. The voice dock
 * is not part of this component: it is mounted once in AppRouter.
 */
import { Bot, ChevronDown, ChevronLeft, CloudOff, ListChecks } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { pageTitle } from "../../config/brand";
import { CATALOG } from "../../features/conversation/catalog";
import { registry } from "../../features/conversation/worldActions";
import { useExploration } from "../../features/exploration/explorationStore";
import { useQuiz } from "../../features/quiz/quizStore";
import { QuizButton } from "../quiz/QuizButton";
import { isTourActive, useTour } from "../../features/tours/tourStore";
import { useVoice } from "../../features/voice/voiceSession";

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
  /** One line: what to do next. */
  objective?: string;
  /** Small floating toolbar (scene-specific buttons). */
  toolbar?: ReactNode;
  scene: ReactNode;
  /** HUD overlay for walkable scenes. */
  hud?: ReactNode;
  rail: ReactNode;
  companion: ReactNode;
  /** Changing this value opens Chirag's panel (a new piece of feedback). */
  companionSignal?: unknown;
  topExtra?: ReactNode;
  /** Lessons are running from the bundled copy because the server could not be reached. */
  offline?: boolean;
  /** Open the mission panel by default (activities that live in the panel). */
  openRail?: boolean;
}

export function WorldShell({ world, title, kicker, backTo, missions, activeMission, onMission, progress, objective, toolbar, scene, hud, rail, companion, companionSignal, topExtra, offline, openRail = false }: WorldShellProps) {
  // One panel at a time (shared with the object inspector): see explorationStore.openPanel.
  const railOpen = useExploration((s) => s.panel) === "mission";
  const setRailOpen = (open: boolean) => useExploration.getState().openPanel(open ? "mission" : "none");
  const historyOpen = useVoice((s) => s.dockOpen);
  const worldId = useExploration((s) => s.worldId);
  const here = registry.world.conversationWorld ?? worldId;
  const quizTopic = CATALOG.topics.find((t) => t.world_id === here && t.status === "available");
  const quizOpen = useQuiz((s) => s.phase !== "closed");
  useEffect(() => {
    if (quizOpen) useExploration.getState().openPanel("none"); // one large panel at a time
  }, [quizOpen]);
  const overlay = useExploration((s) => s.mode) !== "explore" && Boolean(hud);
  useEffect(() => {
    document.title = pageTitle(title);
  }, [title]);
  useEffect(() => {
    if (openRail) setRailOpen(true);
  }, [openRail]);
  // New feedback from Chirag: it is spoken and captioned in the voice dock; the mission drawer shows the outcome.
  useEffect(() => {
    // During a tour the 3D view stays clear: the same feedback is spoken and captioned.
    if (companionSignal && !isTourActive(useTour.getState().status)) setRailOpen(true);
  }, [companionSignal]);
  const idx = missions?.findIndex((m) => m.id === activeMission) ?? -1;

  return (
    <div data-world={world} className="flex h-full flex-col bg-ink-950 text-warm">
      <header className="relative z-40 flex items-center gap-2 border-b border-white/10 bg-ink-900/95 px-2 py-1.5 sm:gap-3 sm:px-3">
        <Link to={backTo.to} className="tool-btn shrink-0" aria-label={`Back to ${backTo.label}`} title={`Back to ${backTo.label}`}>
          <ChevronLeft size={18} aria-hidden />
        </Link>
        <div className="min-w-0 leading-tight">
          <p className="hidden truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-world2 sm:block">{kicker}</p>
          <h1 className="truncate font-display text-base font-semibold text-warm">{title}</h1>
        </div>
        <div className="hidden min-w-0 flex-1 items-center gap-2 overflow-x-auto lg:flex">{topExtra}</div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {offline && (
            <span className="hidden items-center gap-1 rounded-full border border-amber-300/40 px-2 py-0.5 text-[11px] text-amber-200 sm:flex" title="The server could not be reached. The bundled lesson and the built-in tutor are in use; progress stays on this device.">
              <CloudOff size={12} aria-hidden /> Offline copy
            </span>
          )}
          {progress && progress.total > 0 && (
            <div className="hidden items-center gap-2 md:flex" role="group" aria-label={`Exploration progress ${progress.done} of ${progress.total}`}>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-world2 transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
              <span className="text-xs text-ink-400">
                {progress.done}/{progress.total}
              </span>
            </div>
          )}
          <button className={`btn-shell px-2 py-1.5 text-xs ${historyOpen ? "!bg-world" : ""}`} onClick={() => useVoice.setState({ dockOpen: !historyOpen })} aria-expanded={historyOpen} title="Conversation with Chirag (in the voice dock)">
            <Bot size={16} aria-hidden /> Chirag
          </button>
        </div>
      </header>

      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div className="absolute inset-0">{scene}</div>
        {hud}

        {/* objective chip and mission panel */}
        <div className={`pointer-events-none absolute left-2 top-2 z-20 flex max-h-[calc(100%-8rem)] w-[min(92vw,330px)] flex-col gap-2 ${overlay && !railOpen ? "opacity-90" : ""}`}>
          <button className="drawer pointer-events-auto flex items-start gap-2 px-3 py-2 text-left text-sm" onClick={() => setRailOpen(!railOpen)} aria-expanded={railOpen} aria-controls="mission-panel">
            <ListChecks size={16} className="mt-0.5 shrink-0 text-world2" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-world2">{idx >= 0 && missions ? `Mission ${idx + 1} of ${missions.length}: ${missions[idx].label}` : "Mission"}</span>
              <span className="block text-xs leading-snug">{objective ?? "Explore freely."}</span>
            </span>
            <ChevronDown size={16} className={`mt-0.5 shrink-0 transition-transform ${railOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {railOpen && (
            <section id="mission-panel" className="drawer pointer-events-auto flex min-h-0 flex-col gap-3 overflow-y-auto p-3" aria-label="Mission details">
              {topExtra && <div className="lg:hidden">{topExtra}</div>}
              {missions && missions.length > 1 && (
                <nav aria-label="Missions" className="flex flex-wrap gap-1">
                  {missions.map((m, i) => (
                    <button key={m.id} onClick={() => onMission?.(m.id)} aria-current={m.id === activeMission ? "step" : undefined} className={`chip ${m.id === activeMission ? "chip-on" : "chip-off"}`}>
                      <span aria-hidden>{m.done ? "✓" : i + 1}</span> {m.label}
                    </button>
                  ))}
                </nav>
              )}
              {toolbar && <div className="flex flex-wrap gap-1 md:hidden">{toolbar}</div>}
              <div className="flex flex-col gap-2 border-b border-white/10 pb-3" role="group" aria-label="Chirag's feedback">
                {companion}
              </div>
              {rail}
              {quizTopic && <QuizButton topicId={quizTopic.id} mode="MISSION_CHECK" label="Check what I learned" className="btn-shell self-start" />}
            </section>
          )}
        </div>

        {/* scene toolbar */}
        {toolbar && !overlay && (
          <div className="absolute right-3 top-2 z-10 hidden max-w-[42vw] flex-wrap items-center justify-end gap-1 md:flex" role="toolbar" aria-label="Scene controls">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-ink-900/90 p-1 shadow-xl">{toolbar}</div>
          </div>
        )}

      </div>
    </div>
  );
}
