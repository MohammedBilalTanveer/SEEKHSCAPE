import { useMemo } from "react";
import { COMPONENT_POSITIONS } from "../../../features/circuit/layout";
import { batteryLabel } from "../textures";
import { Terminal } from "./Terminal";

/** 6 V lantern-style lab cell with + (red) and - (black) posts. Replaceable by battery.glb. */
export function Battery() {
  const label = useMemo(() => batteryLabel(), []);
  return (
    <group position={COMPONENT_POSITIONS.battery} name="battery">
      <mesh position={[0, 0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.22, 0.2, 0.15]} />
        <meshStandardMaterial attach="material-0" color="#1e3a8a" roughness={0.5} />
        <meshStandardMaterial attach="material-1" color="#1e3a8a" roughness={0.5} />
        <meshStandardMaterial attach="material-2" color="#111827" roughness={0.6} />
        <meshStandardMaterial attach="material-3" color="#111827" roughness={0.6} />
        <meshStandardMaterial attach="material-4" map={label} roughness={0.45} />
        <meshStandardMaterial attach="material-5" map={label} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.203, 0]}>
        <boxGeometry args={[0.2, 0.006, 0.13]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} />
      </mesh>
      <Terminal id="battery.pos" />
      <Terminal id="battery.neg" />
    </group>
  );
}
