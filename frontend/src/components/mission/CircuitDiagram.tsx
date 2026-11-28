import { TERMINAL_IDS, TERMINAL_LABELS, type TerminalId } from "../../features/circuit/circuitTypes";
import { WIRE_COLORS } from "../../features/circuit/layout";
import { useExperimentStore } from "../../store/experimentStore";

const P: Record<TerminalId, [number, number]> = {
  "battery.pos": [40, 150],
  "battery.neg": [120, 150],
  "switch.a": [140, 46],
  "switch.b": [220, 46],
  "bulb.a": [240, 150],
  "bulb.b": [320, 150],
};

/** Interactive 2D schematic. Mirrors the 3D bench and is the full fallback when WebGL is unavailable. */
export function CircuitDiagram({ large = false }: { large?: boolean }) {
  const { wires, switchOn, circuit, pendingTerminal, selectedWireId, clickTerminal, selectWire, toggleSwitch } = useExperimentStore();
  const on = circuit.bulbOn;

  return (
    <svg viewBox="0 0 360 200" className={large ? "h-auto w-full max-w-2xl" : "h-auto w-full"} role="group" aria-label="Circuit diagram">
      <rect x="0" y="0" width="360" height="200" rx="12" className="fill-slate-50" />
      {/* battery */}
      <line x1="40" y1="150" x2="72" y2="150" className="stroke-slate-400" strokeWidth="2" />
      <line x1="88" y1="150" x2="120" y2="150" className="stroke-slate-400" strokeWidth="2" />
      <line x1="74" y1="132" x2="74" y2="168" className="stroke-slate-800" strokeWidth="4" />
      <line x1="86" y1="140" x2="86" y2="160" className="stroke-slate-800" strokeWidth="4" />
      <text x="80" y="188" textAnchor="middle" className="fill-slate-600 text-[11px]">battery</text>
      <text x="62" y="134" className="fill-red-600 text-[13px] font-bold">+</text>
      <text x="93" y="136" className="fill-slate-800 text-[13px] font-bold">-</text>
      {/* switch */}
      <g onClick={toggleSwitch} className="cursor-pointer" role="button" aria-label={switchOn ? "Open the switch" : "Close the switch"}>
        <line x1="140" y1="46" x2="160" y2="46" className="stroke-slate-400" strokeWidth="2" />
        <line x1="200" y1="46" x2="220" y2="46" className="stroke-slate-400" strokeWidth="2" />
        <line x1="160" y1="46" x2={switchOn ? 200 : 194} y2={switchOn ? 46 : 22} className="stroke-slate-800" strokeWidth="3" strokeLinecap="round" />
        <rect x="150" y="14" width="60" height="44" fill="transparent" />
      </g>
      <text x="180" y="76" textAnchor="middle" className="fill-slate-600 text-[11px]">switch ({switchOn ? "closed" : "open"})</text>
      {/* bulb */}
      <circle cx="280" cy="150" r="20" className={on ? "fill-amber-300 stroke-amber-600" : "fill-white stroke-slate-800"} strokeWidth="2.5" />
      <path d="M266 136 L294 164 M294 136 L266 164" className={on ? "stroke-amber-700" : "stroke-slate-800"} strokeWidth="2" />
      <line x1="240" y1="150" x2="260" y2="150" className="stroke-slate-400" strokeWidth="2" />
      <line x1="300" y1="150" x2="320" y2="150" className="stroke-slate-400" strokeWidth="2" />
      <text x="280" y="188" textAnchor="middle" className="fill-slate-600 text-[11px]">bulb ({on ? "ON" : "off"})</text>

      {wires.map((w, i) => {
        const [x1, y1] = P[w.from];
        const [x2, y2] = P[w.to];
        const mx = (x1 + x2) / 2;
        const my = Math.min(y1, y2) - 28 - Math.abs(x2 - x1) * 0.12;
        const selected = selectedWireId === w.id;
        return (
          <path
            key={w.id}
            d={`M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}`}
            fill="none"
            stroke={selected ? "#f59e0b" : WIRE_COLORS[i % WIRE_COLORS.length]}
            strokeWidth={selected ? 5 : 3.5}
            strokeLinecap="round"
            className="cursor-pointer"
            onClick={() => selectWire(selected ? null : w.id)}
          >
            <title>{`Wire: ${TERMINAL_LABELS[w.from]} to ${TERMINAL_LABELS[w.to]}`}</title>
          </path>
        );
      })}

      {TERMINAL_IDS.map((t) => {
        const [x, y] = P[t];
        const isPending = pendingTerminal === t;
        return (
          <circle
            key={t}
            cx={x}
            cy={y}
            r={isPending ? 9 : 7}
            tabIndex={0}
            role="button"
            aria-label={`${TERMINAL_LABELS[t]}${isPending ? " (selected)" : ""}`}
            aria-pressed={isPending}
            className={`cursor-pointer outline-none focus:stroke-blue-600 ${isPending ? "fill-amber-400 stroke-amber-700" : "fill-yellow-600 stroke-yellow-900 hover:fill-blue-500"}`}
            strokeWidth="2"
            onClick={() => clickTerminal(t)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                clickTerminal(t);
              }
            }}
          />
        );
      })}
    </svg>
  );
}
