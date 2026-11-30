/** Shared building blocks for content-driven worlds (History, Geography): lesson loading, evidence-labelled
 *  fact cards, sources, visit checklists and the guide-mission loop with server-verified completion. */
import { BookOpen, CheckCircle2, Circle, ExternalLink } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { GuideFeedback, Lesson, LessonFact } from "../../api/types";
import { offlineGuide, offlineLesson } from "../../features/tutor/offlineTutor";
import { anonymousClientId } from "../../store/experimentStore";

export const FACT_STATUS: Record<LessonFact["status"], { label: string; cls: string; hint: string }> = {
  evidence: { label: "Evidence", cls: "bg-emerald-100 text-emerald-800", hint: "Supported directly by excavation, measurement or records." },
  interpretation: { label: "Interpretation", cls: "bg-blue-100 text-blue-800", hint: "What scholars infer from the evidence." },
  debated: { label: "Debated", cls: "bg-amber-100 text-amber-900", hint: "Scholars disagree, or it is not yet known." },
  reconstruction: { label: "Reconstruction", cls: "bg-violet-100 text-violet-800", hint: "Our 3D model: shapes and details are inferred." },
  approximate: { label: "Approximate", cls: "bg-slate-200 text-slate-700", hint: "Simplified for learning; not exact." },
  unknown: { label: "Unknown / not established", cls: "bg-rose-100 text-rose-800", hint: "Not established by the evidence; the model does not invent it." },
};

export function FactStatusBadge({ status }: { status: LessonFact["status"] }) {
  const s = FACT_STATUS[status];
  return (
    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${s.cls}`} title={s.hint}>
      {s.label}
    </span>
  );
}

export function useLesson(id: string) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const load = useCallback(() => {
    let live = true;
    setError(null);
    const loadBundled = () =>
      offlineLesson(id).then((l) => {
        if (!live) return;
        setLesson((cur) => (cur?.id === id ? cur : l));
        setOffline(true);
        if (!l) setError("Could not load the lesson.");
      });
    // A sleeping server must not hold up the world: start from the bundled copy, then swap in the live lesson.
    const slow = setTimeout(() => void loadBundled(), 4000);
    api
      .lesson(id)
      .then((l) => {
        if (!live) return;
        setLesson(l);
        setOffline(false);
      })
      .catch(() => live && void loadBundled())
      .finally(() => clearTimeout(slow));
    return () => {
      live = false;
      clearTimeout(slow);
    };
  }, [id]);
  useEffect(load, [load]);
  return { lesson, error, retry: () => void load(), offline };
}

export function FactCards({ lesson, ids }: { lesson: Lesson; ids: string[] }) {
  const facts = ids.map((id) => lesson.facts.find((f) => f.id === id)).filter(Boolean) as LessonFact[];
  const sourceTitle = (sid: string) => lesson.sources.find((s) => s.id === sid);
  return (
    <ul className="space-y-2">
      {facts.map((f) => (
        <li key={f.id} className="rounded-lg border border-slate-200 bg-white p-2 text-sm">
          <FactStatusBadge status={f.status} />
          {f.confidence && <span className="ml-1 text-[10px] uppercase tracking-wide text-slate-600">confidence: {f.confidence}</span>}
          <p className="mt-1 text-slate-800">{f.text}</p>
          {f.reconstruction_notes && <p className="mt-1 text-[11px] italic text-violet-700">Model note: {f.reconstruction_notes}</p>}
          <p className="mt-1 text-[11px] text-slate-600">
            Source:{" "}
            {f.sources.map((sid, i) => {
              const s = sourceTitle(sid);
              return (
                <span key={sid}>
                  {i > 0 && "; "}
                  {s ? (
                    <a href={s.url} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                      {s.publisher}
                    </a>
                  ) : (
                    sid
                  )}
                </span>
              );
            })}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function SourcesPanel({ lesson }: { lesson: Lesson }) {
  return (
    <details className="rounded-lg border border-slate-200 bg-white/80 p-2 text-xs text-slate-700">
      <summary className="cursor-pointer font-semibold">
        <BookOpen size={12} className="mr-1 inline" aria-hidden /> Sources and further reading ({lesson.sources.length})
      </summary>
      <ul className="mt-2 space-y-1">
        {lesson.sources.map((s) => (
          <li key={s.id}>
            <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-blue-700 hover:underline">
              {s.title} <ExternalLink size={10} aria-hidden />
            </a>{" "}
            · {s.publisher} · accessed {s.accessed} · <em>{s.verification}</em>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-slate-600">Labels: {Object.values(FACT_STATUS).map((s) => `${s.label} = ${s.hint}`).join(" ")}</p>
    </details>
  );
}

export function VisitChecklist({ items, visited }: { items: { id: string; label: string }[]; visited: Set<string> }) {
  return (
    <ul className="grid grid-cols-2 gap-1 text-xs" aria-label="Places to explore">
      {items.map((i) => (
        <li key={i.id} className={`flex items-center gap-1 ${visited.has(i.id) ? "text-emerald-700" : "text-slate-600"}`}>
          {visited.has(i.id) ? <CheckCircle2 size={12} aria-hidden /> : <Circle size={12} aria-hidden />} {i.label}
          <span className="sr-only">{visited.has(i.id) ? "(visited)" : "(not yet visited)"}</span>
        </li>
      ))}
    </ul>
  );
}

/** Guide mission loop: tutor feedback from the shared rubric endpoint; completion re-verified by the server. */
export function useGuideMission(missionId: string, requiredVisits: string[], visitedAll: Set<string>, context: Record<string, unknown> = {}, allowedVisits: string[] = []) {
  // Only ids this mission knows about are reported: the server rejects anything outside required + allowed,
  // and visits made for other missions (e.g. opening a terrain view) must not block saving.
  const knownKey = [...requiredVisits, ...allowedVisits].join("|");
  const visited = useMemo(() => {
    const known = new Set(knownKey.split("|"));
    return new Set([...visitedAll].filter((v) => known.has(v)));
  }, [visitedAll, knownKey]);
  const [explanation, setExplanation] = useState("");
  const [feedback, setFeedback] = useState<GuideFeedback | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [completed, setCompleted] = useState<null | { saved: boolean }>(null);

  useEffect(() => {
    setExplanation("");
    setFeedback(null);
    setCompleted(null);
    setStatus("idle");
    setAttemptId(null);
    let live = true;
    api
      .createAttempt(anonymousClientId(), missionId)
      .then((a) => live && setAttemptId(a.attempt_id))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [missionId]);

  const explored = requiredVisits.every((v) => visited.has(v));

  // Report each new visit to the server as it happens (the server only accepts this mission's locations).
  const posted = useRef(new Set<string>());
  useEffect(() => {
    posted.current = new Set();
  }, [attemptId]);
  useEffect(() => {
    if (!attemptId) return;
    for (const v of visited) {
      if (posted.current.has(v)) continue;
      posted.current.add(v);
      api.attemptEvent(attemptId, v).catch(() => undefined);
    }
  }, [attemptId, visited]);

  const complete = useCallback(
    async (text: string, level: GuideFeedback["understanding"] | null) => {
      let saved = false;
      if (attemptId) {
        try {
          const r = await api.completeAttempt(attemptId, { circuit: { wires: [], switch_on: false }, guide: { visited: [...visited] }, explanation_text: text, understanding_level: level });
          saved = r.completed;
        } catch {
          saved = false;
        }
      }
      setCompleted({ saved });
    },
    [attemptId, visited],
  );

  const submit = useCallback(
    async (text: string, objectId?: string | null, language?: string) => {
      const t = text.trim();
      if (!t) return;
      setExplanation(text);
      setStatus("loading");
      setError(null);
      try {
        const body = { mission_id: missionId, student_text: t, object_id: objectId ?? null, language, context: { ...context, visited: [...visited], explored } };
        // Unreachable server: the bundled rubric answers instead (same rules, see offlineTutor.ts).
        const fb = await api.guideFeedback(body).catch(async (e) => {
          const local = e instanceof ApiError && (e.status === 0 || e.status >= 500) ? await offlineGuide(body) : null;
          if (!local) throw e;
          return local;
        });
        setFeedback(fb);
        setStatus("idle");
        // Answers about one object are practice; the mission question decides completion.
        if (!objectId && explored && fb.understanding !== "not_yet") await complete(t, fb.understanding);
      } catch (e) {
        setStatus("error");
        setError(e instanceof ApiError ? e.message : "The tutor is unavailable right now.");
      }
    },
    [missionId, context, visited, explored, complete],
  );

  return { explanation, setExplanation, feedback, status, error, submit, explored, completed, finishAnyway: () => complete(explanation, feedback?.understanding ?? null), reset: () => setCompleted(null) };
}

/** Shown if a 3D scene fails (WebGL context loss, driver issue): the panels keep working. */
export function SceneFailed() {
  return (
    <div className="grid h-full place-items-center bg-slate-100 p-4 text-center text-sm text-slate-600">
      The 3D view could not start on this device. You can still use the panels, lists and fact cards to complete the mission.
    </div>
  );
}
