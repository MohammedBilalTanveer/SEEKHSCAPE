import { ArrowRight, Keyboard, Mic, MonitorSpeaker } from "lucide-react";
import { Link } from "react-router-dom";
import { BRAND } from "../config/brand";
import { SUBJECTS } from "../features/subjects/registry";
import { PlatformLayout } from "../components/platform/PlatformLayout";
import { StatusBadge } from "../components/platform/TopicCard";

export default function PlatformHome() {
  return (
    <PlatformLayout>
      <section className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 px-4 py-14 text-white sm:px-8">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-blue-300">Voice-first 3D learning</p>
          <h1 className="mt-2 text-4xl font-extrabold sm:text-6xl">{BRAND.name}</h1>
          <p className="mt-2 text-xl font-semibold text-amber-300 sm:text-2xl">{BRAND.tagline}</p>
          <p className="mt-4 max-w-2xl text-lg text-slate-200">
            Enter a 3D world, try things, and explain your thinking out loud. {BRAND.companion}, {BRAND.companionRole}, listens, spots misconceptions and asks
            the next question.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/science/electricity" className="btn-primary px-5 py-3 text-base">
              Start in the Electricity Lab <ArrowRight size={18} aria-hidden />
            </Link>
            <Link to="/history/ancient-egypt" className="btn-secondary px-5 py-3 text-base">
              Walk inside the Great Pyramid
            </Link>
          </div>
          <ul className="mt-8 grid gap-3 text-sm text-slate-200 sm:grid-cols-3">
            <li className="flex gap-2"><Mic size={18} className="shrink-0 text-blue-300" aria-hidden /> Speak with Wispr Flow dictation, or your browser microphone where supported.</li>
            <li className="flex gap-2"><Keyboard size={18} className="shrink-0 text-blue-300" aria-hidden /> Typing always works and uses the same tutor.</li>
            <li className="flex gap-2"><MonitorSpeaker size={18} className="shrink-0 text-blue-300" aria-hidden /> {BRAND.companion} reads briefings and feedback aloud, with captions and a mute switch.</li>
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-10 sm:px-8" aria-labelledby="subjects-title">
        <h2 id="subjects-title" className="text-2xl font-bold text-slate-900">Choose a world</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          {SUBJECTS.map((s) => (
            <Link
              key={s.id}
              to={s.route}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <div className={`h-24 bg-gradient-to-br ${s.accent}`} aria-hidden />
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-xl font-bold text-slate-900">{s.title}</h3>
                <p className="mt-1 flex-1 text-sm text-slate-600">{s.pitch}</p>
                <ul className="mt-3 space-y-1">
                  {s.topics.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-2 text-sm text-slate-700">
                      <span>{t.title}</span>
                      <StatusBadge status={t.status} />
                    </li>
                  ))}
                </ul>
              </div>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-xs text-slate-500">
          Simulations are simplified educational models. History reconstructions label what is evidence and what is interpretation. Maps are educational, not
          survey or navigation grade.
        </p>
      </section>
    </PlatformLayout>
  );
}
