import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Wire as WireModel } from "../../../features/circuit/circuitTypes";
import { terminalWorldPosition } from "../../../features/circuit/layout";
import { useExploration } from "../../../features/exploration/explorationStore";
import { useExperimentStore } from "../../../store/experimentStore";

const PARTICLES = 4;

/** Flexible insulated wire: a Catmull-Rom curve lifted off the bench, rendered as a tube.
 *  When current flows, small glowing charges travel along it in the conventional direction. */
export function Wire({ wire, color }: { wire: WireModel; color: string }) {
  const selected = useExperimentStore((s) => s.selectedWireId === wire.id);
  const flow = useExperimentStore((s) => s.circuit.currentFlow[wire.id]);
  const selectWire = useExperimentStore((s) => s.selectWire);
  const [hovered, setHovered] = useState(false);
  const dots = useRef<(THREE.Mesh | null)[]>([]);

  const curve = useMemo(() => {
    const a = new THREE.Vector3(...terminalWorldPosition(wire.from));
    const b = new THREE.Vector3(...terminalWorldPosition(wire.to));
    const span = a.distanceTo(b);
    const lift = 0.06 + span * 0.18;
    const mid = a.clone().lerp(b, 0.5);
    mid.y = Math.max(a.y, b.y) + lift;
    mid.z += 0.04 + span * 0.06; // bow slightly toward the student so wires don't overlap parts
    return new THREE.CatmullRomCurve3([
      a,
      a.clone().add(new THREE.Vector3(0, 0.04, 0)),
      mid,
      b.clone().add(new THREE.Vector3(0, 0.04, 0)),
      b,
    ]);
  }, [wire.from, wire.to]);

  useFrame(({ clock }) => {
    dots.current.forEach((dot, i) => {
      if (!dot) return;
      dot.visible = Boolean(flow);
      if (!flow) return;
      const t = (clock.elapsedTime * 0.35 + i / PARTICLES) % 1;
      dot.position.copy(curve.getPointAt(flow === 1 ? t : 1 - t));
    });
  });

  return (
    <group>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          if (useExploration.getState().closeUp) selectWire(selected ? null : wire.id);
        }}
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
        <tubeGeometry args={[curve, 64, selected ? 0.009 : 0.0065, 10, false]} />
        <meshStandardMaterial
          color={selected ? "#f59e0b" : color}
          roughness={0.45}
          emissive={selected || hovered ? "#f59e0b" : "#000000"}
          emissiveIntensity={selected ? 0.5 : hovered ? 0.25 : 0}
        />
      </mesh>
      {Array.from({ length: PARTICLES }, (_, i) => (
        <mesh key={i} ref={(m) => (dots.current[i] = m)} visible={false}>
          <sphereGeometry args={[0.009, 10, 8]} />
          <meshBasicMaterial color="#fde047" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
