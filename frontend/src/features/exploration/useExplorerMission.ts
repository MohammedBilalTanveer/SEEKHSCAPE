/**
 * Connects a walkable world to its lesson: missions, visits, object questions, the shared voice session and the tutor.
 * Every lesson-based world page uses this one hook.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useGuideMission, useLesson } from "../../components/learning/LessonKit";
import { chiragSays, useVoice, useVoiceSession, type VoiceSessionConfig } from "../voice/voiceSession";
import { useTour } from "../tours/tourStore";
import { useExploration } from "./explorationStore";

export interface ExplorerMissionConfig {
  lessonId: string;
  subjectId: string;
  topicId: string;
  worldId: string;
  /** Limit the world to some of the lesson's missions (default: all). */
  missionIds?: string[];
  initialMission?: string;
  /** Human label of a visit id, for the checklist. */
  label: (id: string) => string;
  /** Deterministic scene state passed to the tutor. */
  observed?: Record<string, unknown>;
  /** Text spoken with the mission; defaults to objective. */
  muteIntro?: boolean;
  /** Replaces the lesson conversation while another activity (the electricity bench) owns it. */
  voice?: VoiceSessionConfig | null;
}

export function useExplorerMission(cfg: ExplorerMissionConfig) {
  const { lesson, error, retry, offline } = useLesson(cfg.lessonId);
  const missions = useMemo(() => (lesson?.missions ?? []).filter((m) => !cfg.missionIds || cfg.missionIds.includes(m.id)), [lesson, cfg.missionIds]);
  const [missionId, setMissionId] = useState<string | null>(cfg.initialMission ?? null);
  const lm = missions.find((m) => m.id === missionId) ?? missions[0];
  const [visited, setVisited] = useState<Set<string>>(new Set());
  const inspectingId = useExploration((s) => s.inspectingId);
  const mode = useExploration((s) => s.mode);
  const guide = useGuideMission(lm?.id ?? cfg.missionIds?.[0] ?? cfg.initialMission ?? "indus_plan", lm?.required_visits ?? [], visited, cfg.observed ?? {}, lm?.allowed_visits ?? []);
  const prompt = lesson?.object_prompts?.find((p) => p.object_id === inspectingId);
  const [done, setDone] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (guide.completed && lm) setDone((d) => new Set(d).add(lm.id));
  }, [guide.completed, lm]);

  const visit = useCallback((id: string) => setVisited((v) => (v.has(id) ? v : new Set(v).add(id))), []);

  /** Inspect an object: record the visit, open its panel, and let Chirag ask about exactly this object. */
  const lastInspection = useRef<string>("");
  const inspect = useCallback(
    (id: string, title: string, factId?: string) => {
      visit(id);
      useExploration.getState().inspect(id);
      const fact = lesson?.facts.find((f) => f.id === factId);
      const q = lesson?.object_prompts?.find((p) => p.object_id === id)?.question;
      lastInspection.current = [`${title}.`, fact?.text, q].filter(Boolean).join(" ");
      chiragSays(lastInspection.current);
    },
    [lesson, visit],
  );
  /** "Explain this": say the inspected object's explanation again. */
  const explainFocus = useCallback(() => {
    if (useExploration.getState().inspectingId && lastInspection.current) chiragSays(lastInspection.current);
    else chiragSays("Walk up to something and press E, or tap it, to inspect it. Then ask me about it.");
  }, []);
  /** "Give me a hint": open the mission drawer with the checklist (Chirag has already said the next step). */
  const showHint = useCallback(() => useExploration.getState().openPanel("mission"), []);

  // Mission briefing, spoken once per mission after the student has entered the world.
  const spoken = useRef<string | null>(null);
  useEffect(() => {
    if (mode !== "explore" || !lm || spoken.current === lm.id || cfg.muteIntro) return;
    // A guided tour is talking: do not talk over it (the briefing is still in the mission drawer).
    const tour = useTour.getState();
    if (tour.requested || tour.tour) {
      spoken.current = lm.id;
      return;
    }
    const first = spoken.current === null;
    spoken.current = lm.id;
    const said = () => useVoice.getState().turns.filter((x) => x.who === "you").at(-1)?.id ?? 0;
    const before = said();
    const t = setTimeout(() => {
      if (said() !== before) return; // the learner has spoken meanwhile: the answer must not be talked over
      // re-check when it fires: a tour may have started in the meantime, and Chirag must not talk over it
      const now = useTour.getState();
      if (!now.requested && !now.tour) chiragSays(`${lm.title}. ${lm.objective}`);
    }, first ? 5500 : 300);
    return () => clearTimeout(t);
  }, [mode, lm, cfg.muteIntro]);

  const missing = (lm?.required_visits ?? []).filter((v) => !visited.has(v));
  const objective = !lm ? "Loading the mission..." : guide.completed ? "Mission complete. Keep exploring or choose the next mission." : missing.length ? `Next: ${cfg.label(missing[0])}` : `Explain to Chirag: ${lm.prompt}`;

  const reply = useMemo(() => (guide.feedback ? { message: guide.feedback.message, followUp: guide.feedback.follow_up } : null), [guide.feedback]);
  useVoiceSession(cfg.voice ?? {
    context: { subjectId: cfg.subjectId, topicId: cfg.topicId, worldId: cfg.worldId, missionId: lm?.id ?? "", currentObjective: objective, focusedObjectId: inspectingId, observedState: { visited: [...visited], ...cfg.observed } },
    question: prompt?.question ?? lm?.prompt,
    onSubmit: (text, ctx) => void guide.submit(text, prompt?.object_id ?? null, ctx.language),
    busy: guide.status === "loading",
    error: guide.error,
    reply,
  });

  const items = (lm?.required_visits ?? []).map((id) => ({ id, label: cfg.label(id) }));
  const idx = lm ? missions.indexOf(lm) : -1;
  return {
    lesson,
    error,
    retry,
    offline,
    missions: missions.map((m) => ({ id: m.id, label: m.title, done: done.has(m.id) })),
    lm,
    explainFocus,
    showHint,
    setMission: setMissionId,
    next: idx >= 0 && idx < missions.length - 1 ? () => setMissionId(missions[idx + 1].id) : undefined,
    visited,
    visit,
    inspect,
    guide,
    prompt,
    objective,
    missing,
    items,
    progress: lm ? { done: lm.required_visits.length - missing.length, total: lm.required_visits.length } : undefined,
  };
}

export type ExplorerMission = ReturnType<typeof useExplorerMission>;
