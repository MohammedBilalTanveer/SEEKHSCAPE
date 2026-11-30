/**
 * Decorative background montage of the real app (recorded from the running worlds: see docs/BUILD_PROGRESS.md
 * Stage 20). Muted, inline, looped, no sound ever. The poster shows first; the video never blocks the text or CTAs.
 * No autoplay when the learner prefers reduced motion or has data saver on; any error falls back to the poster.
 * Small screens get the poster and a play button, so a phone downloads the video only when someone asks for it.
 * A pause button is always available (moving content longer than five seconds must be pausable).
 */
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export const MEDIA = {
  mp4: "/media/seekhscape-overview.mp4",
  webm: "/media/seekhscape-overview.webm",
  poster: "/media/seekhscape-overview-poster.webp",
};

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
const saveData = () => typeof navigator !== "undefined" && Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

const smallScreen = () => typeof window !== "undefined" && window.matchMedia?.("(max-width: 767px)").matches === true;

export function HeroOverviewVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [allowed, setAllowed] = useState(() => !prefersReducedMotion() && !saveData());
  const [onRequest] = useState(smallScreen);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);

  // The learner can ask for less motion while the page is open.
  useEffect(() => {
    const q = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const onChange = () => q.matches && setAllowed(false);
    q?.addEventListener("change", onChange);
    return () => q?.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const v = ref.current;
    if (!v || !allowed) return;
    // Start after the page's own content: the poster is already on screen.
    const id = onRequest ? 0 : window.setTimeout(() => {
      Promise.resolve(v.play()).then(
        () => setPlaying(true),
        () => setPlaying(false), // autoplay refused: the poster stays, the play button still works
      );
    }, 400);
    const onHidden = () => document.hidden && v.pause();
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      window.clearTimeout(id);
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, [allowed, onRequest]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) Promise.resolve(v.play()).then(() => setPlaying(true), () => setFailed(true));
    else {
      v.pause();
      setPlaying(false);
    }
  };

  return (
    <>
      <div className="absolute inset-0 -z-10 overflow-hidden" aria-hidden>
        {failed || !allowed ? (
          <img src={MEDIA.poster} alt="" className="h-full w-full object-cover" width={1280} height={720} />
        ) : (
          <video
            ref={ref}
            className="h-full w-full object-cover"
            poster={MEDIA.poster}
            muted
            loop
            playsInline
            preload={onRequest ? "none" : "metadata"}
            onError={() => setFailed(true)}
            onPause={() => setPlaying(false)}
            onPlay={() => setPlaying(true)}
            data-testid="hero-video"
          >
            <source src={MEDIA.webm} type="video/webm" onError={() => undefined} />
            <source src={MEDIA.mp4} type="video/mp4" onError={() => setFailed(true)} />
          </video>
        )}
      </div>
      {allowed && !failed && (
        <button
          type="button"
          onClick={toggle}
          className="absolute right-3 top-[4.25rem] z-10 inline-flex h-11 min-w-[44px] items-center justify-center gap-2 rounded-full border sm:right-6 lg:right-8 border-white/25 bg-brand-night/60 px-3 text-xs font-semibold text-white backdrop-blur hover:bg-brand-night/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-cyan"
          aria-label={playing ? "Pause the background video" : "Play the background video"}
        >
          {playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />} <span className="hidden sm:inline">{playing ? "Pause video" : "Play video"}</span>
        </button>
      )}
    </>
  );
}
