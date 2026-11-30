/** Chirag as he looks in the worlds (round white head, dark visor, cyan eyes), drawn flat so the home page needs no 3D. */
export function ChiragAvatar({ size = 48, active = false }: { size?: number; active?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable="false" className="shrink-0">
      <line x1="24" y1="4" x2="24" y2="11" stroke="#8fa3c4" strokeWidth="2" />
      <circle cx="24" cy="4" r="3" fill="#9BE7F7" className={active ? "anim-glow" : ""} />
      <circle cx="24" cy="26" r="17" fill="#F3F7FC" />
      <path d="M9 33a17 17 0 0 0 30 0c-4 4-26 4-30 0Z" fill="#35C8E8" opacity="0.75" />
      <rect x="11" y="18" width="26" height="13" rx="6.5" fill="#0B1220" />
      <circle cx="19" cy="24.5" r="2.4" fill="#7FE9FF" className={active ? "anim-glow" : ""} />
      <circle cx="29" cy="24.5" r="2.4" fill="#7FE9FF" className={active ? "anim-glow" : ""} />
      <rect x="17" y="44" width="14" height="3" rx="1.5" fill="#35C8E8" />
    </svg>
  );
}
