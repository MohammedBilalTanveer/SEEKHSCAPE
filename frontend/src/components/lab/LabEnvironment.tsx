/**
 * Procedural modern laboratory room. Temporary replacement for Blender `lab_room.glb`
 * and `workbench.glb`; the experiment engine does not depend on any mesh here.
 */
import { useMemo } from "react";
import * as THREE from "three";
import { BENCH_TOP } from "../../features/circuit/layout";
import { floorTexture, matTexture, posterTexture, whiteboardTexture, woodTexture } from "./textures";

const WALL = "#eef1f4";
const STEEL = { color: "#c7ccd3", metalness: 0.85, roughness: 0.3 };

function Workbench() {
  const wood = useMemo(() => woodTexture(), []);
  const mat = useMemo(() => matTexture(), []);
  const legs: [number, number][] = [
    [-1.15, -0.5],
    [1.15, -0.5],
    [-1.15, 0.5],
    [1.15, 0.5],
  ];
  return (
    <group>
      <mesh position={[0, BENCH_TOP - 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 0.06, 1.15]} />
        <meshStandardMaterial map={wood} roughness={0.55} />
      </mesh>
      <mesh position={[0, BENCH_TOP + 0.001, 0.05]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.8, 0.8]} />
        <meshStandardMaterial map={mat} roughness={0.9} />
      </mesh>
      {legs.map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, (BENCH_TOP - 0.06) / 2, z]} castShadow>
          <boxGeometry args={[0.06, BENCH_TOP - 0.06, 0.06]} />
          <meshStandardMaterial {...STEEL} />
        </mesh>
      ))}
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[2.3, 0.03, 0.03]} />
        <meshStandardMaterial {...STEEL} />
      </mesh>
      {/* Drawer unit */}
      <mesh position={[-0.75, BENCH_TOP - 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.6, 0.38, 1.0]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.4} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={i} position={[-0.75, BENCH_TOP - 0.17 - i * 0.17, 0.505]}>
          <boxGeometry args={[0.18, 0.02, 0.02]} />
          <meshStandardMaterial {...STEEL} />
        </mesh>
      ))}
    </group>
  );
}

function Beaker({ position, height = 0.16, radius = 0.05, liquid = "#38bdf8" }: { position: [number, number, number]; height?: number; radius?: number; liquid?: string }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[radius, radius * 0.92, height, 24, 1, true]} />
        <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.28} roughness={0.05} metalness={0} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -height * 0.2, 0]}>
        <cylinderGeometry args={[radius * 0.9, radius * 0.88, height * 0.5, 24]} />
        <meshStandardMaterial color={liquid} transparent opacity={0.65} roughness={0.2} />
      </mesh>
    </group>
  );
}

function Flask({ position, liquid }: { position: [number, number, number]; liquid: string }) {
  const points = useMemo(
    () => [0.001, 0.07, 0.075, 0.06, 0.03, 0.018, 0.018].map((r, i) => new THREE.Vector2(r, i * 0.035)),
    [],
  );
  return (
    <group position={position}>
      <mesh castShadow>
        <latheGeometry args={[points, 24]} />
        <meshPhysicalMaterial color="#f0f9ff" transparent opacity={0.3} roughness={0.05} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.03, 0]}>
        <sphereGeometry args={[0.055, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color={liquid} transparent opacity={0.7} />
      </mesh>
    </group>
  );
}

function BackCounter() {
  return (
    <group position={[0, 0, -2.6]}>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.5, 0.9, 0.7]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} position={[-2.92 + i * 0.65, 0.45, 0.352]}>
          <boxGeometry args={[0.6, 0.82, 0.01]} />
          <meshStandardMaterial color={i % 3 === 1 ? "#dbeafe" : "#f1f5f9"} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 0.92, 0]} receiveShadow>
        <boxGeometry args={[6.6, 0.04, 0.75]} />
        <meshStandardMaterial color="#334155" roughness={0.35} metalness={0.1} />
      </mesh>
      <Beaker position={[-2.2, 1.02, 0]} />
      <Beaker position={[-2.0, 1.0, 0.1]} height={0.12} liquid="#a3e635" />
      <Flask position={[-1.6, 0.94, 0]} liquid="#f472b6" />
      <Flask position={[1.9, 0.94, 0.05]} liquid="#60a5fa" />
      <Beaker position={[2.3, 1.02, -0.05]} liquid="#fbbf24" />
      {/* Microscope-like instrument silhouette */}
      <group position={[0.8, 0.94, 0]}>
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[0.18, 0.04, 0.22]} />
          <meshStandardMaterial color="#1f2937" />
        </mesh>
        <mesh position={[0, 0.18, -0.06]} rotation={[0.3, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.03, 0.3, 16]} />
          <meshStandardMaterial color="#e5e7eb" metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
      {/* Wall shelves */}
      {[1.45, 1.95].map((y) => (
        <group key={y}>
          <mesh position={[-1.8, y, -0.15]} castShadow>
            <boxGeometry args={[1.6, 0.03, 0.3]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.4} />
          </mesh>
          {[-2.4, -2.1, -1.8, -1.5, -1.2].map((x, i) => (
            <Beaker key={x} position={[x, y + 0.08, -0.15]} height={0.13} radius={0.04} liquid={["#38bdf8", "#34d399", "#fbbf24", "#f87171", "#a78bfa"][i]} />
          ))}
        </group>
      ))}
    </group>
  );
}

function Windows() {
  return (
    <group position={[0, 0, -2.99]}>
      {[-3.4, 3.4].map((x) => (
        <group key={x} position={[x, 1.85, 0]}>
          <mesh>
            <planeGeometry args={[1.6, 1.5]} />
            <meshStandardMaterial color="#dbeafe" emissive="#e0f2fe" emissiveIntensity={1.4} />
          </mesh>
          {[-0.4, 0.4].map((dx) => (
            <mesh key={dx} position={[dx, 0, 0.01]}>
              <boxGeometry args={[0.04, 1.5, 0.02]} />
              <meshStandardMaterial color="#94a3b8" />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.01]}>
            <boxGeometry args={[1.6, 0.04, 0.02]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Plant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.14, 0.4, 20]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
      </mesh>
      {[
        [0, 0.65, 0, 0.28],
        [0.12, 0.85, 0.05, 0.2],
        [-0.12, 0.8, -0.04, 0.22],
      ].map(([x, y, z, r], i) => (
        <mesh key={i} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={i === 1 ? "#4d7c0f" : "#3f6212"} roughness={0.8} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Stool({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 0.05, 24]} />
        <meshStandardMaterial color="#1e3a8a" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.31, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.62, 12]} />
        <meshStandardMaterial {...STEEL} />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <cylinderGeometry args={[0.2, 0.22, 0.03, 24]} />
        <meshStandardMaterial {...STEEL} />
      </mesh>
    </group>
  );
}

export function LabEnvironment() {
  const floor = useMemo(() => floorTexture(), []);
  const board = useMemo(() => whiteboardTexture(), []);
  const poster = useMemo(() => posterTexture(), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 10]} />
        <meshStandardMaterial map={floor} roughness={0.35} metalness={0.05} />
      </mesh>
      <mesh position={[0, 1.6, -3]} receiveShadow>
        <planeGeometry args={[12, 3.2]} />
        <meshStandardMaterial color={WALL} roughness={0.9} />
      </mesh>
      {[-5, 5].map((x) => (
        <mesh key={x} position={[x, 1.6, 0]} rotation={[0, x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} receiveShadow>
          <planeGeometry args={[10, 3.2]} />
          <meshStandardMaterial color={WALL} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 3.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 10]} />
        <meshStandardMaterial color="#f8fafc" />
      </mesh>
      {[-1.5, 1.5].map((x) =>
        [-1.5, 1].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 3.19, z]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[1.2, 0.5]} />
            <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={1.2} />
          </mesh>
        )),
      )}
      {/* Accent stripe */}
      <mesh position={[0, 1.08, -2.995]}>
        <planeGeometry args={[12, 0.06]} />
        <meshStandardMaterial color="#2563eb" />
      </mesh>
      <Windows />
      <BackCounter />
      {/* Whiteboard on back wall */}
      <group position={[0, 1.95, -2.97]}>
        <mesh position={[0, 0, -0.01]}>
          <boxGeometry args={[2.1, 1.1, 0.03]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.01]}>
          <planeGeometry args={[2.0, 1.0]} />
          <meshStandardMaterial map={board} roughness={0.25} />
        </mesh>
      </group>
      <mesh position={[-4.98, 1.7, -1.2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.6, 0.85]} />
        <meshStandardMaterial map={poster} />
      </mesh>
      <Plant position={[3.9, 0, -2.3]} />
      <Stool position={[-0.6, 0, 0.95]} />
      <Stool position={[0.7, 0, 1.0]} />
      <Workbench />
    </group>
  );
}
