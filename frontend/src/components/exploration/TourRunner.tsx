/**
 * Runs guided tours inside a walkable world: starts a requested tour once the learner has entered the world,
 * guides to each stop, explains it with reviewed lesson facts when the learner actually arrives, and waits for
 * "continue". Also handles one-off "guide me to ..." targets. Shows a compact tour bar with Pause / Next / Back /
 * Free explore / End, so the learner can always take control back.
 */
import { ChevronLeft, ChevronRight, Compass, Pause, Play, X } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../api/client";
import offline from "../../content/offline/lessons.json";
import { registry } from "../../features/conversation/worldActions";
import { FIELD_STOPS } from "../../features/geography/field";
import { playerLive, useExploration } from "../../features/exploration/explorationStore";
import type { WorldDef } from "../../features/exploration/types";
import { isFieldTour, tourById, type GuidedTour } from "../../features/tours/tourCatalog";
import { isTourActive, useTour } from "../../features/tours/tourStore";
import { chiragSays } from "../../features/voice/voiceSession";

type FactMap = Record<string, string>;
const OFFLINE = (offline as unknown as { lessons: Record<string, { facts: { id: string; text: string }[] }> }).lessons;
const toMap = (facts: { id: string; text: string }[] | undefined): FactMap => Object.fromEntries((facts ?? []).map((f) => [f.id, f.text]));

function useFacts(lessonId: string | null): FactMap {
  const [facts, setFacts] = useState<FactMap>(() => toMap(lessonId ? OFFLINE[lessonId]?.facts : undefined));
  useEffect(() => {
    if (!lessonId) return;
    let live = true;
    api
      .lesson(lessonId)
      .then((l) => live && setFacts(toMap(l.facts)))
      .catch(() => live && setFacts(toMap(OFFLINE[lessonId]?.facts)));
    return () => {
      live = false;
    };
  }, [lessonId]);
  return facts;
}

/** Text Chirag says at a stop: app narration, then the reviewed facts, then the question. */
export function stopScript(tour: GuidedTour, index: number, facts: FactMap): string {
  const s = tour.stops[index];
  // Field trips: the stop's own description of the place (from features/geography/field.ts) leads.
  const place = isFieldTour(tour) && !s.say ? FIELD_STOPS.find((f) => f.id === s.waypointId)?.intro : undefined;
  return [`${s.title}.`, s.say ?? place, ...s.facts.map((id) => facts[id]).filter(Boolean), s.question].filter(Boolean).join(" ");
}

const ARRIVE = 3.6;

export function TourRunner({ def }: { def: WorldDef }) {
  const t = useTour();
  const mode = useExploration((s) => s.mode);
  const facts = useFacts(t.tour?.lessonId ?? (t.requested ? tourById(t.requested.tourId)?.lessonId ?? null : null));
  const worldKey = registry.world.conversationWorld ?? def.id;
  const stop = t.tour ? t.tour.stops[t.index] : null;

  // 1. Start a requested tour when its world is on screen and the learner has pressed Start.
  useEffect(() => {
    const req = t.requested;
    if (!req || mode !== "explore") return;
    const tour = tourById(req.tourId);
    if (!tour || tour.worldId !== worldKey) return;
    const start = req.waypointId ? Math.max(0, tour.stops.findIndex((s) => s.waypointId === req.waypointId)) : 0;
    useTour.getState().begin(tour.id, start);
    chiragSays(tour.intro);
  }, [t.requested, mode, worldKey]);

  // 1b. After the short introduction, start guiding (its own effect, so starting the tour cannot cancel it).
  useEffect(() => {
    if (t.status !== "introducing") return;
    const timer = setTimeout(() => useTour.getState().setStatus("guiding_to_stop"), 1500);
    return () => clearTimeout(timer);
  }, [t.status]);

  // 2. Guiding: point the companion and the beacon at the stop (field trips travel to the stop's patch instead).
  useEffect(() => {
    if (!t.tour || !stop || t.status !== "guiding_to_stop") return;
    if (isFieldTour(t.tour)) {
      if (def.id !== stop.waypointId) registry.world.openStop?.(stop.waypointId);
      else useTour.setState({ status: "explaining_stop", target: null });
      return;
    }
    const wp = def.waypoints.find((w) => w.id === stop.waypointId);
    if (wp) useTour.getState().setTarget({ waypointId: wp.id, label: stop.title, pos: wp.pos });
    else useTour.getState().next(); // stop not in this world (should not happen: tested)
  }, [t.tour, t.index, t.status, stop, def]);

  // 3. Arrival test, three times a second. Arrival is real movement (or an explicit, labelled jump).
  useEffect(() => {
    const target = t.target;
    if (!target || !(t.status === "guiding_to_stop" || !isTourActive(t.status))) return;
    const id = setInterval(() => {
      const d = Math.hypot(playerLive.x - target.pos[0], playerLive.z - target.pos[2]);
      if (d > ARRIVE || Math.abs(playerLive.y - target.pos[1]) > 3) return;
      clearInterval(id);
      const s = useTour.getState();
      if (s.tour && s.status === "guiding_to_stop") s.setStatus("explaining_stop");
      else {
        chiragSays(`Here is the ${target.label}.`);
        s.setTarget(null);
      }
    }, 330);
    return () => clearInterval(id);
  }, [t.target, t.status]);

  // 4. Explain the stop once, then wait for the learner.
  useEffect(() => {
    if (!t.tour || t.status !== "explaining_stop") return;
    chiragSays(stopScript(t.tour, t.index, facts));
    const last = t.index === t.tour.stops.length - 1;
    useTour.setState({ status: "waiting_for_answer" });
    if (last) {
      const done = setTimeout(() => {
        if (useTour.getState().status === "waiting_for_answer" && useTour.getState().index === t.index) {
          useTour.setState({ status: "completed", target: null });
        }
      }, 400);
      return () => clearTimeout(done);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.status, t.index]);

  // 5. Completion line (said once, after the last stop's explanation).
  useEffect(() => {
    if (t.status === "completed" && t.tour) {
      const line = t.tour.completion;
      const id = setTimeout(() => chiragSays(line), 9000);
      return () => clearTimeout(id);
    }
  }, [t.status, t.tour]);

  if (!t.tour || !["guiding_to_stop", "explaining_stop", "waiting_for_answer", "paused", "free_explore", "introducing"].includes(t.status)) return null;
  const paused = t.status === "paused" || t.status === "free_explore";
  return (
    <div className="pointer-events-auto absolute bottom-[8.5rem] left-2 z-40 flex max-w-[calc(100vw-1rem)] items-center gap-1 rounded-full border border-white/15 bg-ink-900/90 px-2 py-1 text-xs text-warm shadow-xl" role="region" aria-label="Guided tour controls">
      <Compass size={14} className="ml-1 shrink-0 text-world2" aria-hidden />
      <span className="truncate px-1" aria-live="polite">
        {t.status === "free_explore" ? "Exploring freely" : `Stop ${t.index + 1}/${t.tour.stops.length}: ${stop?.title ?? ""}`}
        {t.jumped ? " (jumped)" : ""}
      </span>
      <button className="tool-btn h-7 w-7" onClick={t.previous} disabled={t.index === 0} aria-label="Previous stop">
        <ChevronLeft size={15} aria-hidden />
      </button>
      <button className="tool-btn h-7 w-7" onClick={paused ? t.resume : t.pause} aria-label={paused ? "Resume the tour" : "Pause the tour"}>
        {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}
      </button>
      <button className="tool-btn h-7 w-7" onClick={t.next} aria-label="Next stop">
        <ChevronRight size={15} aria-hidden />
      </button>
      {t.status !== "free_explore" && (
        <button className="rounded-full px-2 py-1 hover:bg-white/10" onClick={t.freeExplore}>
          Free explore
        </button>
      )}
      <button className="tool-btn h-7 w-7" onClick={t.cancel} aria-label="End the tour">
        <X size={14} aria-hidden />
      </button>
    </div>
  );
}
