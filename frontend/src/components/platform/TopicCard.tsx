import { ArrowRight, Clock, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { LANGUAGE_LABELS, type ModuleStatus, type TopicDef } from "../../features/subjects/registry";

export const STATUS_LABEL: Record<ModuleStatus, string> = {
  available: "Available",
  in_development: "In development",
  coming_next: "Coming next",
};

export function StatusBadge({ status }: { status: ModuleStatus }) {
  const cls =
    status === "available" ? "bg-emerald-100 text-emerald-800" : status === "in_development" ? "bg-amber-100 text-amber-800" : "bg-slate-200 text-slate-700";
  const Icon = status === "available" ? ArrowRight : status === "in_development" ? Wrench : Clock;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>
      <Icon size={12} aria-hidden /> {STATUS_LABEL[status]}
    </span>
  );
}

/** Available topics are links; unfinished topics are plain, non-clickable cards. */
export function TopicCard({ topic }: { topic: TopicDef }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-bold text-slate-900">{topic.title}</h3>
        <StatusBadge status={topic.status} />
      </div>
      <p className="mt-1 text-sm text-slate-600">{topic.summary}</p>
      <p className="mt-3 text-xs text-slate-600">
        {topic.grades}
        {topic.experience ? ` · ${topic.experience}` : ""}
        {topic.languages.length > 0 ? ` · ${topic.languages.map((l) => LANGUAGE_LABELS[l]).join(", ")}` : ""}
      </p>
      {topic.status === "available" && topic.objectives.length > 0 && (
        <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">
          {topic.objectives.slice(0, 3).map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      )}
    </>
  );
  if (topic.status === "available" && topic.route) {
    return (
      <Link to={topic.route} className="block rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400">
        {body}
        <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-blue-700">
          Enter <ArrowRight size={14} aria-hidden />
        </span>
      </Link>
    );
  }
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5" aria-disabled="true">
      {body}
    </div>
  );
}
