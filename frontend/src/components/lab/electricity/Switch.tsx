import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { COMPONENT_POSITIONS } from "../../../features/circuit/layout";
import { useExperimentStore } from "../../../store/experimentStore";
import { useExploration } from "../../../features/exploration/explorationStore";
import { Prop } from "./props";
import { Terminal } from "./Terminal";

const OPEN_ANGLE = 1.05;

export const SwitchBody = () => (
  <>
    <Prop name="SwitchBase" />
    <group position={[-0.055, 0.058, 0]} rotation={[0, 0, OPEN_ANGLE]}>
      <Prop name="SwitchBlade" />
    </group>
  </>
);

/** Knife switch: the blade hinges at the left clip and drops into the right clip to close. */
export function Switch() {
  const on = useExperimentStore((s) => s.switchOn);
  const toggle = useExperimentStore((s) => s.toggleSwitch);
  const hinge = useRef<THREE.Group>(null);

  useFrame((_, dt) => {
    if (!hinge.current) return;
    hinge.current.rotation.z = THREE.MathUtils.damp(hinge.current.rotation.z, on ? 0 : OPEN_ANGLE, 10, dt);
  });

  return (
    <group position={COMPONENT_POSITIONS.switch} name="switch">
      <Prop name="SwitchBase" />
      <group
        ref={hinge}
        position={[-0.055, 0.058, 0]}
        rotation={[0, 0, OPEN_ANGLE]}
        onClick={(e) => {
          e.stopPropagation();
          if (useExploration.getState().closeUp) toggle();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <Prop name="SwitchBlade" />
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
