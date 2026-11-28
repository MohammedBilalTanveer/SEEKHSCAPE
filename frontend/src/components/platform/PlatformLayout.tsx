import { Sparkles } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { BRAND, pageTitle } from "../../config/brand";
import { SUBJECTS } from "../../features/subjects/registry";
import { SpeechToggle } from "./SpeechToggle";

/** Shared header for platform pages (home, subject hubs, history and geography worlds). */
export function PlatformLayout({ title, children, fill = false }: { title?: string; children: ReactNode; fill?: boolean }) {
  useEffect(() => {
    document.title = pageTitle(title);
  }, [title]);

  return (
    <div className={`flex ${fill ? "h-full" : "min-h-full"} flex-col`}>
      <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-200 bg-white/90 px-4 py-2 backdrop-blur">
        <Link to="/" className="flex items-center gap-2" aria-label={`${BRAND.name} home`}>
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-slate-900 text-amber-300" aria-hidden>
            <Sparkles size={18} />
          </span>
          <span className="text-base font-extrabold text-slate-900">{BRAND.name}</span>
        </Link>
        <nav aria-label="Subjects" className="flex flex-1 flex-wrap gap-1">
          {SUBJECTS.map((s) => (
            <NavLink
              key={s.id}
              to={s.route}
              className={({ isActive }) =>
                `rounded-full px-3 py-1 text-sm font-semibold transition ${isActive ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`
              }
            >
              {s.title}
            </NavLink>
          ))}
        </nav>
        <SpeechToggle />
      </header>
      <main className={fill ? "relative flex-1 overflow-hidden" : "flex-1"}>{children}</main>
    </div>
  );
}
