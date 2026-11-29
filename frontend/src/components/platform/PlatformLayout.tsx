import { ArrowRight, Menu, Sparkles, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { BRAND, pageTitle } from "../../config/brand";
import { SUBJECTS } from "../../features/subjects/registry";
import { SpeechToggle } from "./SpeechToggle";

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <span className="grid place-items-center rounded-xl bg-gradient-to-br from-brand-blue to-brand-cyan text-white shadow-[0_6px_18px_-6px_rgb(53_200_232/0.8)]" style={{ width: size, height: size }} aria-hidden>
      <Sparkles size={size * 0.5} />
    </span>
  );
}

const navLinkCls = (active: boolean) =>
  `relative rounded-lg px-3 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan ${
    active ? "text-white after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-brand-cyan" : "text-white/70 hover:text-white"
  }`;

/**
 * Shared header for platform pages (home and subject hubs).
 * `overlay` (home): transparent over the dark hero, turning solid once the page scrolls.
 */
export function PlatformLayout({ title, children, fill = false, overlay = false }: { title?: string; children: ReactNode; fill?: boolean; overlay?: boolean }) {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.title = pageTitle(title);
  }, [title]);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  useEffect(() => setMenuOpen(false), [location.pathname, location.hash]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const solid = !overlay || scrolled || menuOpen;
  const exploreActive = location.pathname === "/" && location.hash === "#worlds";

  return (
    <div className={`flex ${fill ? "h-full" : "min-h-full"} flex-col bg-brand-mist`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-text">
        Skip to content
      </a>
      <header
        className={`${overlay ? "fixed inset-x-0" : "sticky"} top-0 z-40 transition-colors duration-300 ${
          solid ? "border-b border-white/10 bg-brand-night/95 shadow-[0_8px_24px_-16px_rgb(0_0_0/0.6)] backdrop-blur" : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan" aria-label={`${BRAND.name} home`}>
            <BrandMark />
            <span className="text-[15px] font-extrabold tracking-wide text-white">{BRAND.name}</span>
          </Link>

          <nav aria-label="Main" className="ml-4 hidden items-center gap-1 md:flex">
            <Link to={{ pathname: "/", hash: "worlds" }} className={navLinkCls(exploreActive)} aria-current={exploreActive ? "page" : undefined}>
              Explore
            </Link>
            {SUBJECTS.map((s) => (
              <NavLink key={s.id} to={s.route} className={({ isActive }) => navLinkCls(isActive)}>
                {s.title}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden rounded-xl border border-white/10 bg-white/5 sm:block [&_button]:min-h-[36px] [&_button]:text-white/85 [&_button:hover]:bg-white/10 [&_button:hover]:text-white" title="Chirag reads briefings and feedback aloud">
              <SpeechToggle />
            </div>
            <Link to="/science/electricity" className="btn-brand hidden min-h-[40px] px-4 lg:inline-flex">
              Enter the Lab <ArrowRight size={16} aria-hidden />
            </Link>
            <button
              type="button"
              className="grid h-11 w-11 place-items-center rounded-xl text-white hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan md:hidden"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((o) => !o)}
            >
              {menuOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav id="mobile-nav" aria-label="Main (mobile)" className="border-t border-white/10 bg-brand-night px-4 pb-5 pt-3 md:hidden">
            <ul className="flex flex-col gap-1">
              <li>
                <Link to={{ pathname: "/", hash: "worlds" }} className="block rounded-lg px-3 py-3 text-base font-semibold text-white hover:bg-white/10">
                  Explore all worlds
                </Link>
              </li>
              {SUBJECTS.map((s) => (
                <li key={s.id}>
                  <NavLink to={s.route} className={({ isActive }) => `block rounded-lg px-3 py-3 text-base font-semibold ${isActive ? "bg-white/10 text-white" : "text-white/80 hover:bg-white/10"}`}>
                    {s.title}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <span className="text-sm text-white/70">Chirag's voice</span>
              <div className="[&_button]:text-white [&_button:hover]:bg-white/10">
                <SpeechToggle />
              </div>
            </div>
            <Link to="/science/electricity" className="btn-brand mt-3 w-full">
              Enter the Science Lab <ArrowRight size={16} aria-hidden />
            </Link>
          </nav>
        )}
      </header>
      <main id="main" className={fill ? "relative flex-1 overflow-hidden" : "flex-1"}>
        {children}
      </main>
    </div>
  );
}
