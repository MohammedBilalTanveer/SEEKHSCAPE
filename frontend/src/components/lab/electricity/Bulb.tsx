import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { COMPONENT_POSITIONS } from "../../../features/circuit/layout";
import { useExperimentStore } from "../../../store/experimentStore";
import { Terminal } from "./Terminal";

/** Bulb on a holder board. Glass, metal socket and filament are separate meshes. */
export function Bulb() {
  const on = useExperimentStore((s) => s.circuit.bulbOn);
  const level = useRef(0);
  const filament = useRef<THREE.MeshStandardMaterial>(null);
  const glass = useRef<THREE.MeshPhysicalMaterial>(null);
  const halo = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);

  const filamentCurve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        Array.from({ length: 9 }, (_, i) => new THREE.Vector3(-0.024 + i * 0.006, 0.19 + (i % 2 ? 0.006 : -0.006), 0)),
      ),
    [],
  );

  // Smooth warm-up / cool-down animation of the filament.
  useFrame((_, dt) => {
    level.current = THREE.MathUtils.damp(level.current, on ? 1 : 0, 7, dt);
    const l = level.current;
    if (filament.current) filament.current.emissiveIntensity = l * 6;
    if (glass.current) glass.current.emissiveIntensity = l * 0.9;
    if (light.current) light.current.intensity = l * 2.2;
    if (halo.current) {
      halo.current.visible = l > 0.02;
      (halo.current.material as THREE.MeshBasicMaterial).opacity = l * 0.22;
    }
  });

  return (
    <group position={COMPONENT_POSITIONS.bulb} name="bulb">
      <mesh position={[0, 0.02, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.22, 0.04, 0.14]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
      </mesh>
      {/* metal strips from terminals to socket */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.04, 0.042, 0.035]}>
          <boxGeometry args={[0.06, 0.004, 0.012]} />
          <meshStandardMaterial color="#b45309" metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[0, 0.075, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.036, 0.07, 24]} />
        <meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[0.026, 0.03, 0.03, 24]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.9} roughness={0.2} />
      </mesh>
      <mesh position={[0, 0.19, 0]} castShadow>
        <sphereGeometry args={[0.065, 32, 24]} />
        <meshPhysicalMaterial
          ref={glass}
          color="#fffbeb"
          emissive="#fde68a"
          emissiveIntensity={0}
          transparent
          opacity={0.32}
          roughness={0.05}
          clearcoat={1}
          depthWrite={false}
        />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.024, 0.16, 0]}>
          <cylinderGeometry args={[0.0018, 0.0018, 0.06, 6]} />
          <meshStandardMaterial color="#6b7280" metalness={0.8} />
        </mesh>
      ))}
      <mesh>
        <tubeGeometry args={[filamentCurve, 32, 0.0022, 6, false]} />
        <meshStandardMaterial ref={filament} color="#78350f" emissive="#ffb347" emissiveIntensity={0} toneMapped={false} />
      </mesh>
      <mesh ref={halo} position={[0, 0.19, 0]} visible={false}>
        <sphereGeometry args={[0.1, 24, 16]} />
        <meshBasicMaterial color="#fcd34d" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, 0.2, 0]} color="#ffcf70" intensity={0} distance={1.6} decay={2} />
      <Terminal id="bulb.a" />
      <Terminal id="bulb.b" />
    </group>
  );
}
