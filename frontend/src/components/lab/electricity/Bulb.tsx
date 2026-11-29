import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { COMPONENT_POSITIONS } from "../../../features/circuit/layout";
import { useExperimentStore } from "../../../store/experimentStore";
import { Prop } from "./props";
import { Terminal } from "./Terminal";

const GLASS = [[0.021, 0], [0.022, 0.015], [0.03, 0.035], [0.05, 0.062], [0.06, 0.09], [0.058, 0.115], [0.045, 0.138], [0.024, 0.151], [0.001, 0.155]].map(([r, h]) => new THREE.Vector2(r, h));

export const BulbBody = () => (
  <>
    <Prop name="BulbBase" />
    <Prop name="BulbStem" />
    <Prop name="BulbGlass" />
  </>
);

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
      <Prop name="BulbBase" />
      <Prop name="BulbStem" />
      <mesh position={[0, 0.125, 0]}>
        <latheGeometry args={[GLASS, 40]} />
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
