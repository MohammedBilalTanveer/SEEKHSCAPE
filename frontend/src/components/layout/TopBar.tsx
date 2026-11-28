import { ArrowLeft, CheckCircle2, Crosshair, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { BRAND } from "../../config/brand";
import { SpeechToggle } from "../platform/SpeechToggle";
import { useExperimentStore } from "../../store/experimentStore";

export function TopBar() {
  const { missions, missionId, progress, phase, startMission, resetView } = useExperimentStore();
  return (
    <header className="relative z-20 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200/70 bg-white/85 px-4 py-2 backdrop-blur">
      <Link to="/science" className="btn-ghost px-2" aria-label="Back to Science topics">
        <ArrowLeft size={16} aria-hidden />
      </Link>
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-900 text-amber-300" aria-hidden>
          <Zap size={18} />
        </span>
        <div className="leading-tight">
          <p className="text-base font-extrabold text-slate-900">{BRAND.name}</p>
          <p className="text-[11px] text-slate-500">Electricity Lab</p>
        </div>
      </div>
      {phase !== "landing" && (
        <nav aria-label="Missions" className="flex flex-1 flex-wrap gap-1">
          {missions.map((m) => (
            <button
              key={m.id}
              onClick={() => startMission(m.id)}
              aria-current={m.id === missionId ? "step" : undefined}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                m.id === missionId ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {progress[m.id]?.completed && <CheckCircle2 size={12} aria-label="completed" />}
              {String(m.order).padStart(2, "0")} {m.title}
            </button>
          ))}
        </nav>
      )}
      <div className="ml-auto flex items-center gap-1">
        {phase !== "landing" && (
          <button className="btn-ghost hidden lg:inline-flex" onClick={resetView}>
            <Crosshair size={14} aria-hidden /> Reset view
          </button>
        )}
        <SpeechToggle compact />
      </div>
    </header>
  );
}
