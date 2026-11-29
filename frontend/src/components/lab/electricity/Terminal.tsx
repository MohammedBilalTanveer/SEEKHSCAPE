import { Html } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useRef, useState } from "react";
import type * as THREE from "three";
import { TERMINAL_LABELS, type TerminalId } from "../../../features/circuit/circuitTypes";
import { TERMINAL_OFFSETS } from "../../../features/circuit/layout";
import { useExploration } from "../../../features/exploration/explorationStore";
import { useExperimentStore } from "../../../store/experimentStore";

const CAP_COLOR: Partial<Record<TerminalId, string>> = { "battery.pos": "#dc2626", "battery.neg": "#111827" };

/** Brass binding post that the student clicks to start or finish a wire. */
export function Terminal({ id }: { id: TerminalId }) {
  const [hovered, setHovered] = useState(false);
  const ring = useRef<THREE.Mesh>(null);
  const pending = useExperimentStore((s) => s.pendingTerminal);
  const connected = useExperimentStore((s) => s.wires.some((w) => w.from === id || w.to === id));
  const clickTerminal = useExperimentStore((s) => s.clickTerminal);
  const isPending = pending === id;
  const isTarget = pending !== null && !isPending;

  useFrame(({ clock }) => {
    if (!ring.current) return;
    const pulse = isPending || isTarget ? 1 + Math.sin(clock.elapsedTime * 6) * 0.15 : 1;
    ring.current.scale.setScalar(pulse);
  });

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Walking past never wires anything by accident: mouse clicks count only in the bench close-up.
    if (useExploration.getState().closeUp) clickTerminal(id);
  };

  const ringColor = isPending ? "#f59e0b" : hovered ? "#3b82f6" : isTarget ? "#93c5fd" : connected ? "#10b981" : "#94a3b8";

  return (
    <group position={TERMINAL_OFFSETS[id]}>
      <mesh
        onClick={onClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "auto";
        }}
        castShadow
      >
        <cylinderGeometry args={[0.018, 0.022, 0.04, 20]} />
        <meshStandardMaterial color={CAP_COLOR[id] ?? "#c9a227"} metalness={CAP_COLOR[id] ? 0.2 : 0.9} roughness={0.3} />
      </mesh>
      {/* Invisible, larger hit area to make clicking easy */}
      <mesh onClick={onClick} visible={false}>
        <sphereGeometry args={[0.045, 8, 8]} />
      </mesh>
      <mesh ref={ring} position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.026, 0.034, 32]} />
        <meshBasicMaterial color={ringColor} toneMapped={false} />
      </mesh>
      {(hovered || isPending) && (
        <Html position={[0, 0.07, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-md bg-slate-900/90 px-2 py-1 text-xs font-medium text-white shadow">
            {TERMINAL_LABELS[id]}
            {isPending ? " (selected)" : ""}
          </div>
        </Html>
      )}
    </group>
  );
}
