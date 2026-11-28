import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import * as THREE from "three";
import { COMPONENT_POSITIONS } from "../../../features/circuit/layout";
import { useExperimentStore } from "../../../store/experimentStore";
import { Terminal } from "./Terminal";

const OPEN_ANGLE = 1.05;

/** Knife switch: the blade hinges at the left clip and drops into the right clip to close. */
export function Switch() {
  const on = useExperimentStore((s) => s.switchOn);
  const toggle = useExperimentStore((s) => s.toggleSwitch);
  const hinge = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((_, dt) => {
    if (!hinge.current) return;
    hinge.current.rotation.z = THREE.MathUtils.damp(hinge.current.rotation.z, on ? 0 : OPEN_ANGLE, 10, dt);
  });

  return (
    <group position={COMPONENT_POSITIONS.switch} name="switch">
      <mesh position={[0, 0.015, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.3, 0.03, 0.11]} />
        <meshStandardMaterial color="#7c4a1e" roughness={0.6} />
      </mesh>
      {[-0.055, 0.075].map((x) => (
        <mesh key={x} position={[x, 0.045, 0]}>
          <boxGeometry args={[0.02, 0.03, 0.03]} />
          <meshStandardMaterial color="#b87333" metalness={0.9} roughness={0.25} />
        </mesh>
      ))}
      <group
        ref={hinge}
        position={[-0.055, 0.058, 0]}
        rotation={[0, 0, OPEN_ANGLE]}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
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
      >
        <mesh position={[0.07, 0, 0]} castShadow>
          <boxGeometry args={[0.14, 0.006, 0.018]} />
          <meshStandardMaterial color="#b87333" metalness={0.9} roughness={0.2} emissive={hovered ? "#1d4ed8" : "#000000"} emissiveIntensity={0.4} />
        </mesh>
        <mesh position={[0.15, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.012, 0.012, 0.045, 16]} />
          <meshStandardMaterial color={hovered ? "#2563eb" : "#111827"} roughness={0.4} />
        </mesh>
        {/* large invisible hit target */}
        <mesh position={[0.08, 0, 0]} visible={false}>
          <boxGeometry args={[0.2, 0.05, 0.06]} />
        </mesh>
      </group>
      <Terminal id="switch.a" />
      <Terminal id="switch.b" />
    </group>
  );
}
