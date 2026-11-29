import {
  ArrowRight,
  AudioLines,
  Bot,
  Box,
  CheckCircle2,
  Clock,
  Compass,
  FlaskConical,
  Keyboard,
  Landmark,
  MessageCircleQuestion,
  Mic,
  MousePointerClick,
  PencilLine,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { BrandMark, PlatformLayout } from "../components/platform/PlatformLayout";
import { BRAND } from "../config/brand";
import { HeroOverviewVideo } from "../components/home/HeroOverviewVideo";
import { SUBJECTS, type SubjectId } from "../features/subjects/registry";

const IMG = "/assets/home";

// ------------------------------------------------------------------ helpers
/** Fades a block in when it scrolls into view. Without IntersectionObserver (or with reduced motion via CSS) it is simply shown. */
function Reveal({ children, className = "", delay = 0, as: Tag = "div" }: { children: ReactNode; className?: string; delay?: number; as?: "div" | "li" }) {
  const ref = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");
  useEffect(() => {
    if (visible || !ref.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [visible]);
  return (
    <Tag ref={ref as never} className={`reveal ${visible ? "is-visible" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

function Waveform({ bars = 18, className = "" }: { bars?: number; className?: string }) {
  return (
    <span className={`flex h-6 items-center gap-[3px] ${className}`} aria-hidden>
      {Array.from({ length: bars }, (_, i) => (
        <span key={i} className="wave-bar w-[3px] rounded-full bg-current" style={{ height: `${30 + ((i * 37) % 70)}%`, animationDelay: `${(i % 6) * 0.12}s` }} />
      ))}
    </span>
  );
}

function SectionHeading({ eyebrow, title, intro, dark = false, id }: { eyebrow: string; title: ReactNode; intro?: string; dark?: boolean; id?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className={`eyebrow ${dark ? "text-brand-cyan" : "text-brand-blue"}`}>{eyebrow}</p>
      <h2 id={id} className={`mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl ${dark ? "text-white" : "text-brand-text"}`}>
        {title}
      </h2>
      {intro && <p className={`mt-4 text-base sm:text-lg ${dark ? "text-white/70" : "text-brand-muted"}`}>{intro}</p>}
    </div>
  );
}

// ------------------------------------------------------------------ hero
function Hero() {
  return (
    <section className="relative isolate flex min-h-[640px] items-center overflow-hidden bg-brand-night pb-20 pt-28 sm:min-h-[min(100svh,860px)] sm:pt-32" aria-labelledby="hero-title" aria-describedby="hero-video-note">
      <HeroOverviewVideo />
      {/* contrast for the text: dark on the left and at the bottom, the footage stays visible on the right */}
      <div className="pointer-events-none absolute inset-0 -z-0 bg-gradient-to-r from-brand-night via-brand-night/80 to-brand-night/10" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-brand-night to-transparent" aria-hidden />

      <div className="relative mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-xl">
          <p className="eyebrow flex items-center gap-2 text-brand-cyan">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-cyan" aria-hidden /> Voice-first immersive learning
          </p>
          <h1 id="hero-title" className="mt-5 text-[2.5rem] font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl xl:text-[3.6rem]">
            Don't just learn the world. <span className="block bg-gradient-to-r from-brand-amber to-[#ffdf9a] bg-clip-text text-transparent">Step inside it.</span>
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-white/80">
            Speak, explore and interact. Tell {BRAND.companion} what you want to learn, like "take me inside the Great Pyramid", and step into a 3D world where you
            experiment and explain what you discover.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link to={{ pathname: "/", hash: "worlds" }} className="btn-brand px-6 text-base">
              Start exploring <ArrowRight size={18} aria-hidden />
            </Link>
            <Link to={{ pathname: "/", hash: "how" }} className="btn-brand-outline px-6 text-base">
              See how it works
            </Link>
          </div>
          <div className="mt-8 inline-flex items-center gap-3 rounded-full border border-white/10 bg-brand-night/60 py-2 pl-2 pr-4 text-sm text-white/85 backdrop-blur">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-cyan/15 text-brand-cyan">
              <Mic size={16} aria-hidden />
            </span>
            <span>
              <strong className="font-semibold text-white">Voice-first:</strong> press <strong className="font-semibold text-white">Talk to {BRAND.companion}</strong> (bottom right), or type.
            </span>
          </div>
        </div>
      </div>
      <p id="hero-video-note" className="absolute bottom-5 left-4 right-44 text-[11px] text-white/55 sm:left-6 lg:left-8">
        Background: real footage from SEEKHSCAPE: the Science Lab, Mohenjo-daro, Giza, inside the Great Pyramid and a Ganga field trip.
      </p>
    </section>
  );
}

// ------------------------------------------------------------------ value (Explore / Experiment / Explain)
const VALUES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Compass, title: "Explore", text: "Enter interactive 3D learning environments, from a lab bench to the Giza plateau." },
  { icon: FlaskConical, title: "Experiment", text: "Manipulate objects and discover how things work, with results from real simulations." },
  { icon: AudioLines, title: "Explain", text: `Speak naturally with ${BRAND.companion} and get feedback on your reasoning.` },
];

function ValueStrip() {
  return (
    <section className="relative z-10 -mt-px bg-brand-mist px-4 pt-16 sm:px-6 lg:px-8" aria-label="What you do in SEEKHSCAPE">
      <ul className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-3">
        {VALUES.map((v, i) => (
          <Reveal as="li" key={v.title} delay={i * 80} className="group rounded-2xl border border-brand-line bg-white p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-lift">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-blue/10 text-brand-blue transition group-hover:bg-brand-blue group-hover:text-white">
              <v.icon size={22} aria-hidden />
            </span>
            <p className="mt-4 text-xs font-bold tracking-[0.18em] text-brand-muted">0{i + 1}</p>
            <h3 className="mt-1 text-xl font-bold text-brand-text">{v.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-brand-muted">{v.text}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------ subject cards
const SUBJECT_ART: Record<SubjectId, { img: string; alt: string; icon: LucideIcon; blurb: string }> = {
  science: {
    img: `${IMG}/card-science.webp`,
    alt: "A battery, knife switch and glowing bulb wired together on the Electricity Lab bench.",
    icon: FlaskConical,
    blurb: "Build, experiment and discover the science behind everyday things.",
  },
  history: {
    img: `${IMG}/card-history.webp`,
    alt: "Split view: the Pyramid of Khafre at Giza beside the Great Stupa at Sanchi, both from SEEKHSCAPE's 3D scenes.",
    icon: Landmark,
    blurb: "Travel through time, discover ancient civilisations and explore the stories behind history.",
  },
  geography: {
    img: `${IMG}/card-geography.webp`,
    alt: "The 3D Earth globe centred on India with rivers, borders and physical regions.",
    icon: Compass,
    blurb: "Explore our planet, discover landscapes and understand how the world works.",
  },
};

function SubjectCards() {
  return (
    <section id="worlds" className="scroll-mt-20 bg-brand-mist px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="worlds-title">
      <SectionHeading id="worlds-title" eyebrow="Learning worlds" title="Choose a world to step into" intro="Each world is a 3D space with missions. Topics marked Available work today; the rest are labelled Coming next." />
      <div className="mx-auto mt-12 grid max-w-7xl gap-6 md:grid-cols-2 lg:grid-cols-3">
        {SUBJECTS.map((s, i) => {
          const art = SUBJECT_ART[s.id];
          const available = s.topics.filter((t) => t.status === "available");
          return (
            <Reveal key={s.id} delay={i * 90} className="group flex flex-col overflow-hidden rounded-2xl border border-brand-line bg-white shadow-soft transition duration-300 hover:-translate-y-1 hover:shadow-lift">
              <div className="relative aspect-[16/10] overflow-hidden bg-brand-deep">
                <img src={art.img} alt={art.alt} width={960} height={600} loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
                <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-brand-night/80 to-transparent" aria-hidden />
                <span className="absolute bottom-3 left-4 inline-flex items-center gap-2 text-white">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-white/15 backdrop-blur">
                    <art.icon size={18} aria-hidden />
                  </span>
                  <span className="text-xl font-bold">{s.title}</span>
                </span>
              </div>
              <div className="flex flex-1 flex-col p-6">
                <p className="text-sm leading-relaxed text-brand-muted">{art.blurb}</p>
                <p className="mt-5 text-xs font-semibold text-brand-text">
                  {available.length} of {s.topics.length} modules available
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-brand-line" aria-hidden>
                  <div className="h-full rounded-full bg-gradient-to-r from-brand-blue to-brand-cyan" style={{ width: `${(available.length / s.topics.length) * 100}%` }} />
                </div>
                <ul className="mt-4 flex-1 space-y-2" aria-label={`${s.title} modules`}>
                  {s.topics.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3 text-sm">
                      <span className={t.status === "available" ? "font-medium text-brand-text" : "text-brand-muted"}>{t.title}</span>
                      {t.status === "available" ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 size={11} aria-hidden /> Available
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                          <Clock size={11} aria-hidden /> Coming next
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <Link to={s.route} className="btn-brand mt-6 w-full" aria-label={`Explore ${s.title}`}>
                  Explore {s.title} <ArrowRight size={16} aria-hidden />
                </Link>
              </div>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ voice-first
const VOICE_POINTS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Mic, title: "Wispr Flow desktop dictation", text: "Click the answer box and dictate with Wispr Flow on your computer. The text lands in the box like typing; SEEKHSCAPE does not control the Wispr app." },
  { icon: AudioLines, title: "Browser microphone", text: "Where your browser supports speech recognition, use the built-in microphone option." },
  { icon: Keyboard, title: "Type whenever you prefer", text: "Typing always works and goes to the same tutor." },
  { icon: PencilLine, title: "Review before you send", text: "Every transcript stays editable, so you can fix a word before submitting." },
  { icon: MessageCircleQuestion, title: `${BRAND.companion} guides your thinking`, text: "Feedback names what you got right, spots common misconceptions and asks a follow-up question." },
];

function VoiceSection() {
  return (
    <section className="relative overflow-hidden bg-brand-night px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="voice-title">
      <div className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-brand-blue/15 blur-[120px]" aria-hidden />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
        <div>
          <p className="eyebrow text-brand-cyan">Voice-first by design</p>
          <h2 id="voice-title" className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Your voice is the beginning of every discovery.
          </h2>
          <ul className="mt-8 space-y-5">
            {VOICE_POINTS.map((p, i) => (
              <Reveal as="li" key={p.title} delay={i * 60} className="flex gap-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-brand-cyan">
                  <p.icon size={18} aria-hidden />
                </span>
                <div>
                  <h3 className="font-semibold text-white">{p.title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/65">{p.text}</p>
                </div>
              </Reveal>
            ))}
          </ul>
          <p className="mt-6 text-xs text-white/45">A direct Wispr API mode exists for deployments that configure it on the server; it is off unless set up.</p>
        </div>

        {/* illustration of the answer loop (not live data) */}
        <Reveal className="relative">
          <div className="rounded-2xl border border-white/10 bg-brand-deep p-5 shadow-[0_30px_80px_-30px_rgb(0_0_0/0.8)] sm:p-6" role="img" aria-label="Illustration: a student's spoken answer appears as an editable transcript, then Chirag replies with feedback and a follow-up question.">
            <div className="flex items-center gap-3">
              <span className="relative grid h-12 w-12 place-items-center rounded-full bg-brand-blue text-white">
                <span className="absolute inset-0 animate-ping rounded-full bg-brand-blue/40 motion-reduce:hidden" />
                <Mic size={20} />
              </span>
              <Waveform bars={28} className="h-10 flex-1 text-brand-cyan" />
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/70">Listening</span>
            </div>
            <div className="mt-5 rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                <PencilLine size={12} /> Your transcript · editable
              </p>
              <p className="mt-2 text-sm leading-relaxed text-white">
                "The bulb glows because the switch closes the circuit, so current can flow from the battery through the bulb and back."
              </p>
            </div>
            <div className="mt-4 flex gap-3 rounded-xl bg-white p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-blue text-white">
                <Bot size={18} />
              </span>
              <div>
                <p className="text-sm font-bold text-brand-text">
                  {BRAND.companion} <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Understood</span>
                </p>
                <p className="mt-1 text-sm text-brand-muted">You linked the closed switch to a complete path. What would happen if one wire came loose?</p>
              </div>
            </div>
          </div>
          <p className="mt-3 text-center text-xs text-white/40">Illustration of the answer loop</p>
        </Reveal>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ how it works
const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Mic, title: "Speak", text: `Tell ${BRAND.companion} what you want to learn, or ask a question.` },
  { icon: Box, title: "Enter", text: "Chirag opens the right 3D world and starts a guided walk." },
  { icon: MousePointerClick, title: "Explore", text: "Walk, inspect objects and run real simulations." },
  { icon: Sparkles, title: "Understand", text: `Explain your observations to ${BRAND.companion} and receive feedback.` },
];

function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="how-title">
      <SectionHeading id="how-title" eyebrow="How it works" title="Speak, enter, explore, understand" />
      <ol className="relative mx-auto mt-12 grid max-w-6xl gap-8 md:grid-cols-4 md:gap-6">
        <div className="absolute left-[12.5%] right-[12.5%] top-7 hidden h-px bg-gradient-to-r from-brand-blue/0 via-brand-blue/40 to-brand-blue/0 md:block" aria-hidden />
        {STEPS.map((s, i) => (
          <Reveal as="li" key={s.title} delay={i * 100} className="relative flex gap-4 md:flex-col md:items-center md:text-center">
            <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-night text-brand-cyan shadow-soft ring-8 ring-white">
              <s.icon size={24} aria-hidden />
              <span className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand-amber text-[11px] font-extrabold text-brand-night">{i + 1}</span>
            </span>
            <div>
              <h3 className="text-lg font-bold text-brand-text md:mt-4">{s.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-brand-muted">{s.text}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

// ------------------------------------------------------------------ discovery previews (all link to implemented experiences)
const DISCOVERIES: { q: string; tag: string; to: string; img: string; alt: string }[] = [
  { q: "Can you build a working electric circuit?", tag: "Science · Electricity Lab", to: "/science/electricity", img: `${IMG}/discover-circuit.webp`, alt: "Wires connecting a battery, switch and lit bulb on the lab bench." },
  { q: "What lies inside the Great Pyramid?", tag: "History · Ancient Egypt", to: "/history/ancient-egypt", img: `${IMG}/discover-pyramid.webp`, alt: "Looking up the corbelled stone walls of the Grand Gallery inside the Great Pyramid." },
  { q: "How did the Indus Valley civilisation plan its cities?", tag: "History · Mohenjo-daro", to: "/history/india?site=mohenjo-daro", img: `${IMG}/discover-indus.webp`, alt: "Brick houses along a grid of streets and drains in the Mohenjo-daro reconstruction." },
  { q: "How do mountains and rivers shape the land?", tag: "Geography · Terrain", to: "/geography/explorer?view=terrain", img: `${IMG}/discover-terrain.webp`, alt: "3D relief of the Indian subcontinent with the Himalaya rising above the Ganga plain." },
];

function Discover() {
  return (
    <section className="bg-brand-mist px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="discover-title">
      <SectionHeading id="discover-title" eyebrow="Start with a question" title="What will you discover today?" />
      <ul className="mx-auto mt-12 grid max-w-7xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {DISCOVERIES.map((d, i) => (
          <Reveal as="li" key={d.q} delay={i * 70}>
            <Link to={d.to} className="group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-brand-deep shadow-soft transition hover:-translate-y-1 hover:shadow-lift focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2 sm:aspect-[3/4]">
              <img src={d.img} alt={d.alt} width={800} height={500} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-night via-brand-night/50 to-transparent" aria-hidden />
              <div className="absolute inset-x-0 bottom-0 p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-cyan">{d.tag}</p>
                <p className="mt-2 text-lg font-bold leading-snug text-white">{d.q}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-amber">
                  Find out <ArrowRight size={14} className="transition group-hover:translate-x-1" aria-hidden />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------ final CTA + footer
function FinalCta() {
  return (
    <section className="bg-brand-mist px-4 pb-20 sm:px-6 lg:px-8" aria-labelledby="cta-title">
      <Reveal className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-brand-night px-6 py-14 text-center sm:px-12">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-blue/30 blur-[90px]" aria-hidden />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-brand-cyan/20 blur-[90px]" aria-hidden />
        <h2 id="cta-title" className="relative text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          Your next discovery is <span className="text-brand-amber">one step away.</span>
        </h2>
        <p className="relative mx-auto mt-4 max-w-xl text-white/70">Pick a world, try something, and tell {BRAND.companion} what you found.</p>
        <div className="relative mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to={{ pathname: "/", hash: "worlds" }} className="btn-brand px-6 text-base">
            Start Exploring <ArrowRight size={18} aria-hidden />
          </Link>
          <Link to="/science/electricity" className="btn-brand-outline px-6 text-base">
            Enter the Science Lab
          </Link>
        </div>
      </Reveal>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-white/10 bg-brand-night px-4 py-12 text-white/70 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-[1.4fr_1fr_1.4fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandMark size={32} />
            <span className="font-extrabold tracking-wide text-white">{BRAND.name}</span>
          </div>
          <p className="mt-3 max-w-sm text-sm leading-relaxed">
            {BRAND.tagline} A voice-first, immersive 3D learning world where students explore, experiment and explain their thinking to {BRAND.companion}.
          </p>
        </div>
        <nav aria-label="Footer">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/40">Worlds</p>
          <ul className="mt-3 space-y-2 text-sm">
            {SUBJECTS.map((s) => (
              <li key={s.id}>
                <Link to={s.route} className="hover:text-white">
                  {s.title}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/science/electricity" className="hover:text-white">
                Electricity Lab
              </Link>
            </li>
          </ul>
        </nav>
        <div className="space-y-3 text-xs leading-relaxed">
          <p>
            <strong className="text-white/90">About the experience.</strong> Simulations are simplified educational models. History scenes label evidence, interpretation and reconstruction; maps and terrain are educational, not survey grade.
          </p>
          <p>
            <strong className="text-white/90">Voice.</strong> Speech is optional: every answer can be typed, and {BRAND.companion}'s spoken voice can be muted from the header.
          </p>
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-7xl border-t border-white/10 pt-6 text-xs text-white/40">
        © {new Date().getFullYear()} {BRAND.name}. Built for keyboard and screen-reader use; content needs teacher review before classroom use.
      </p>
    </footer>
  );
}

// ------------------------------------------------------------------ page
export default function PlatformHome() {
  const location = useLocation();
  useEffect(() => {
    if (!location.hash) return;
    const el = document.getElementById(location.hash.slice(1));
    el?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [location.hash]);

  return (
    <PlatformLayout overlay>
      <Hero />
      <ValueStrip />
      <SubjectCards />
      <VoiceSection />
      <HowItWorks />
      <Discover />
      <FinalCta />
      <Footer />
    </PlatformLayout>
  );
}
