import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import type { Guidance } from "../../features/missions/guidance";

const EYE_COLOR: Record<Guidance["companionMood"], string> = {
  idle: "#60a5fa",
  thinking: "#a78bfa",
  happy: "#34d399",
  concerned: "#f87171",
};

/** "Chirag" - a small hovering lab companion robot (procedural stand-in for lab_assistant.glb). */
export function LabAssistant({ mood }: { mood: Guidance["companionMood"] }) {
  const body = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (body.current) {
      body.current.position.y = 1.3 + Math.sin(t * 1.6) * 0.025 + (mood === "happy" ? Math.abs(Math.sin(t * 5)) * 0.03 : 0);
      body.current.rotation.y = -0.25 + Math.sin(t * 0.5) * 0.12;
    }
    if (head.current) head.current.rotation.z = mood === "thinking" ? Math.sin(t * 1.2) * 0.12 : mood === "concerned" ? -0.1 : 0;
    if (eyes.current) eyes.current.scale.y = Math.sin(t * 2.3) > 0.97 ? 0.1 : 1; // blink
  });

  const eye = EYE_COLOR[mood];
  return (
    <group ref={body} position={[0.3, 1.12, -0.5]}>
      <mesh castShadow>
        <capsuleGeometry args={[0.07, 0.06, 8, 16]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.3} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0, 0.068]}>
        <circleGeometry args={[0.025, 24]} />
        <meshStandardMaterial color={eye} emissive={eye} emissiveIntensity={0.6} />
      </mesh>
      <group ref={head} position={[0, 0.15, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.085, 32, 24]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.25} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0, 0.05]} scale={[1, 0.7, 0.6]}>
          <sphereGeometry args={[0.07, 32, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.4} />
        </mesh>
        <group ref={eyes} position={[0, 0.005, 0.093]}>
          {[-0.025, 0.025].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <capsuleGeometry args={[0.009, mood === "happy" ? 0.002 : 0.012, 4, 8]} />
              <meshBasicMaterial color={eye} toneMapped={false} />
            </mesh>
          ))}
        </group>
        <mesh position={[0, 0.11, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.05, 8]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <sphereGeometry args={[0.014, 16, 12]} />
          <meshBasicMaterial color={eye} toneMapped={false} />
        </mesh>
      </group>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.085, 0.01, 0]} rotation={[0, 0, s * 0.35]}>
          <capsuleGeometry args={[0.016, 0.06, 4, 8]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
      ))}
    </group>
  );
}
