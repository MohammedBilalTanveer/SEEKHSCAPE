/** Home page sections that show honest status: languages, example requests, and where the content comes from. */
import { Accessibility, BookOpenCheck, MessageSquareText, ShieldCheck, type LucideIcon } from "lucide-react";
import { BRAND } from "../../config/brand";
import { HOME_LANGUAGES, LAYERS, STATUS_WORD, type LanguageStatus } from "./languages";
import { welcome } from "./welcomeStore";

const STATUS_CLS: Record<LanguageStatus, string> = {
  tested: "bg-emerald-300/15 text-emerald-200",
  beta: "bg-brand-amber/15 text-brand-amber",
  unverified: "bg-white/10 text-white/80",
  none: "bg-white/5 text-white/70",
};

export function LanguageSection() {
  return (
    <section id="languages" className="scroll-mt-20 bg-brand-deep px-4 py-20 text-white sm:px-6 lg:px-8" aria-labelledby="languages-title">
      <div className="mx-auto max-w-7xl">
        <div className="max-w-2xl">
          <p className="eyebrow text-brand-cyan">Languages</p>
          <h2 id="languages-title" className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Talk in your language
          </h2>
          <p className="mt-4 text-white/75">
            English is the language we test. The other five are early work, so each step is marked separately. Pick your language in {BRAND.companion}'s panel; it stays until you change it.
          </p>
        </div>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HOME_LANGUAGES.map((l) => (
            <li key={l.id} className="rounded-2xl border border-white/10 bg-brand-night p-5">
              <h3 className="text-lg font-bold">
                {l.label}
                {l.native !== l.label && (
                  <span lang={l.lang} className="ml-2 text-base font-medium text-white/70">
                    {l.native}
                  </span>
                )}
              </h3>
              <dl className="mt-3 space-y-1.5 text-sm">
                {LAYERS.map((layer, i) => (
                  <div key={layer} className="flex items-center justify-between gap-3">
                    <dt className="text-white/75">{layer}</dt>
                    <dd className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLS[l.status[i]]}`}>{STATUS_WORD[l.status[i]]}</dd>
                  </div>
                ))}
              </dl>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-3xl text-sm text-white/75">
          Tested: covered by automated tests. Beta: built, but not reviewed by a native speaker. Not checked: it may or may not work for you. English only: this part is in English for now.
          Speaking and spoken voices depend on your browser and device.
        </p>
      </div>
    </section>
  );
}

export const EXAMPLES: { say: string; does: string; lang?: string }[] = [
  { say: "Take me inside the Great Pyramid", does: "Opens the pyramid's passages and a guided walk" },
  { say: "I want to learn about Mohenjo-daro", does: "Opens the city and starts its tour" },
  { say: "I want to learn about electricity", does: "Opens the lab with a circuit to wire" },
  { say: "Show me the monsoon on the Western Ghats", does: "Opens a field trip through the rain" },
  { say: "What is photosynthesis?", does: "Answers here; you stay on this page" },
  { say: "Mujhe pyramid ke andar le chalo", does: "The same pyramid, asked in Hinglish (beta)", lang: "hi-Latn" },
];

export function ExamplePrompts() {
  return (
    <section id="try" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="try-title">
      <div className="mx-auto max-w-5xl">
        <p className="eyebrow text-brand-blue">Try it now</p>
        <h2 id="try-title" className="mt-3 text-3xl font-extrabold tracking-tight text-brand-text sm:text-4xl">
          Things you can say
        </h2>
        <p className="mt-4 max-w-2xl text-brand-muted">Press one and it is sent to {BRAND.companion}, just as if you had said it.</p>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {EXAMPLES.map((e) => (
            <li key={e.say}>
              <button
                type="button"
                onClick={(ev) => welcome.ask(e.say, ev.currentTarget)}
                className="flex min-h-[72px] w-full items-start gap-3 rounded-2xl border border-brand-line bg-brand-mist p-4 text-left transition hover:border-brand-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
              >
                <MessageSquareText size={20} className="mt-0.5 shrink-0 text-brand-blue" aria-hidden />
                <span>
                  <span lang={e.lang} className="block font-semibold text-brand-text">
                    “{e.say}”
                  </span>
                  <span className="mt-0.5 block text-sm text-brand-muted">{e.does}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const TRUST: { id: string; icon: LucideIcon; title: string; text: string }[] = [
  {
    id: "sources",
    icon: BookOpenCheck,
    title: "Where the content comes from",
    text: "Lesson facts carry a source, and history scenes mark what is evidence, interpretation or reconstruction. Simulations are simplified for learning. Maps and terrain are not survey grade. No subject expert has reviewed the content yet, so a teacher should check it before class.",
  },
  {
    id: "privacy",
    icon: ShieldCheck,
    title: "Your privacy",
    text: "No account is needed. The microphone starts only when you press Talk. This site stores no audio, though your browser may send speech to its own service. What you say or type goes to our server to be answered, and to an AI service if one is switched on. Please don't share personal details.",
  },
  {
    id: "accessibility",
    icon: Accessibility,
    title: "Accessibility",
    text: "Everything spoken is also written, and everything you can say you can type. Pages work with a keyboard, and motion stops if your device asks for less. If 3D is not available, worlds fall back to lists and diagrams.",
  },
];

export function TrustSection() {
  return (
    <section id="trust" className="scroll-mt-20 bg-white px-4 py-20 sm:px-6 lg:px-8" aria-labelledby="trust-title">
      <h2 id="trust-title" className="mx-auto max-w-6xl text-3xl font-extrabold tracking-tight text-brand-text sm:text-4xl">
        Sources, privacy and access
      </h2>
      <ul className="mx-auto mt-8 grid max-w-6xl gap-8 md:grid-cols-3">
        {TRUST.map((t) => (
          <li key={t.id} id={t.id} className="scroll-mt-24">
            <t.icon size={24} className="text-brand-blue" aria-hidden />
            <h3 className="mt-3 text-lg font-bold text-brand-text">{t.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-brand-muted">{t.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
