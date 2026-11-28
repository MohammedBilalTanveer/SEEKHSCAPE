/**
 * Procedural Circuit Workshop components (stand-ins for Blender GLBs listed in assetManifest.ts).
 * Every part has explicit, named terminal anchors (TERMINAL_OFFSETS) - never mesh child indices.
 */
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { BENCH_TOP } from "../../features/circuit/layout";
import type { Part, PartResult } from "../../features/workshop/solver";
import { fmtA, fmtV } from "../../features/workshop/solver";
import { useLabelTexture, type V3 } from "./primitives";

export const TERMINAL_OFFSETS: Record<Part["kind"], { a: V3; b: V3 }> = {
  battery: { a: [-0.055, 0.215, 0], b: [0.055, 0.215, 0] },
  bulb: { a: [-0.08, 0.06, 0.035], b: [0.08, 0.06, 0.035] },
  resistor: { a: [-0.1, 0.045, 0], b: [0.1, 0.045, 0] },
  rheostat: { a: [-0.15, 0.045, 0.04], b: [0.15, 0.045, 0.04] },
  led: { a: [-0.07, 0.045, 0.03], b: [0.07, 0.045, 0.03] },
  switch: { a: [-0.11, 0.05, 0], b: [0.11, 0.05, 0] },
  fuse: { a: [-0.1, 0.045, 0], b: [0.1, 0.045, 0] },
  ammeter: { a: [-0.045, 0.125, 0.045], b: [0.045, 0.125, 0.045] },
  voltmeter: { a: [-0.045, 0.125, 0.045], b: [0.045, 0.125, 0.045] },
};

export function terminalLabel(p: Part, end: "a" | "b"): string {
  switch (p.kind) {
    case "battery":
      return `${p.label} ${end === "a" ? "+" : "-"}`;
    case "led":
      return `${p.label} ${(end === "a") !== Boolean(p.reversed) ? "anode (+, long leg)" : "cathode (-)"}`;
    case "ammeter":
    case "voltmeter":
      return `${p.label} ${end === "a" ? "+ (red)" : "COM (black)"}`;
    default:
      return `${p.label} ${end === "a" ? "left end" : "right end"}`;
  }
}

export const terminalWorld = (slot: [number, number], kind: Part["kind"], end: "a" | "b"): V3 => {
  const o = TERMINAL_OFFSETS[kind][end];
  return [slot[0] + o[0], BENCH_TOP + o[1], slot[1] + o[2]];
};

export const terminalCap = (p: Part, end: "a" | "b") =>
  p.kind === "battery" || p.kind === "ammeter" || p.kind === "voltmeter" ? (end === "a" ? "#dc2626" : "#111827") : undefined;

const BAND: Record<number, string[]> = {
  10: ["#7c2d12", "#111827", "#111827"],
  20: ["#dc2626", "#111827", "#111827"],
  50: ["#16a34a", "#111827", "#111827"],
  100: ["#7c2d12", "#111827", "#7c2d12"],
  150: ["#7c2d12", "#16a34a", "#7c2d12"],
};

function Board({ w, d = 0.1, color = "#e2e8f0" }: { w: number; d?: number; color?: string }) {
  return (
    <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
      <boxGeometry args={[w, 0.024, d]} />
      <meshStandardMaterial color={color} roughness={0.55} />
    </mesh>
  );
}

function BatteryModel({ part }: { part: Part }) {
  const label = useLabelTexture([`${part.value ?? 6} V`, "LAB CELL  + red  - black"], { bg: "#1e3a8a", fg: "#ffffff", w: 512, h: 256 });
  return (
    <group>
      <mesh position={[0, 0.1, 0]} castShadow>
        <boxGeometry args={[0.22, 0.2, 0.15]} />
        <meshStandardMaterial attach="material-0" color="#1e3a8a" />
        <meshStandardMaterial attach="material-1" color="#1e3a8a" />
        <meshStandardMaterial attach="material-2" color="#111827" />
        <meshStandardMaterial attach="material-3" color="#111827" />
        <meshStandardMaterial attach="material-4" map={label} />
        <meshStandardMaterial attach="material-5" map={label} />
      </mesh>
    </group>
  );
}

function BulbModel({ r }: { r?: PartResult }) {
  const level = useRef(0);
  const fil = useRef<THREE.MeshStandardMaterial>(null);
  const light = useRef<THREE.PointLight>(null);
  const glass = useRef<THREE.MeshPhysicalMaterial>(null);
  const target = r?.brightness ?? 0;
  useFrame((_, dt) => {
    level.current = THREE.MathUtils.damp(level.current, target, 7, dt);
    if (fil.current) fil.current.emissiveIntensity = level.current * 6;
    if (glass.current) glass.current.emissiveIntensity = level.current * 0.9;
    if (light.current) light.current.intensity = level.current * 2;
  });
  return (
    <group>
      <Board w={0.22} d={0.14} />
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.03, 0.034, 0.06, 20]} />
        <meshStandardMaterial color="#d1d5db" metalness={0.9} roughness={0.25} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <sphereGeometry args={[0.06, 28, 20]} />
        <meshPhysicalMaterial ref={glass} color="#fffbeb" emissive="#fde68a" emissiveIntensity={0} transparent opacity={0.32} roughness={0.05} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.16, 0]}>
        <torusGeometry args={[0.018, 0.0025, 6, 24]} />
        <meshStandardMaterial ref={fil} color="#78350f" emissive="#ffb347" emissiveIntensity={0} toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, 0.18, 0]} color="#ffcf70" intensity={0} distance={1.4} decay={2} />
    </group>
  );
}

function ResistorModel({ part, w = 0.2 }: { part: Part; w?: number }) {
  const bands = BAND[part.value ?? 10] ?? BAND[10];
  return (
    <group>
      <Board w={w} d={0.07} />
      <mesh position={[0, 0.045, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.014, 0.014, 0.09, 18]} />
        <meshStandardMaterial color="#e7d3a8" roughness={0.6} />
      </mesh>
      {bands.map((c, i) => (
        <mesh key={i} position={[-0.025 + i * 0.018, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0145, 0.0145, 0.007, 18]} />
          <meshStandardMaterial color={c} />
        </mesh>
      ))}
      <mesh position={[0.03, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.0145, 0.0145, 0.007, 18]} />
        <meshStandardMaterial color="#d4a017" metalness={0.6} />
      </mesh>
      <mesh position={[0, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.002, 0.002, w - 0.02, 6]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.9} />
      </mesh>
    </group>
  );
}

function RheostatModel({ part }: { part: Part }) {
  const pos = ((part.value ?? 0) / 24) * 0.22 - 0.11;
  return (
    <group>
      <Board w={0.34} d={0.12} color="#cbd5e1" />
      <mesh position={[0, 0.05, -0.01]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.025, 0.025, 0.26, 24]} />
        <meshStandardMaterial color="#b45309" metalness={0.7} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.085, -0.01]}>
        <boxGeometry args={[0.26, 0.006, 0.006]} />
        <meshStandardMaterial color="#6b7280" metalness={0.8} />
      </mesh>
      <mesh position={[pos, 0.082, -0.01]} castShadow>
        <boxGeometry args={[0.03, 0.03, 0.06]} />
        <meshStandardMaterial color="#1d4ed8" />
      </mesh>
    </group>
  );
}

function LedModel({ part, r }: { part: Part; r?: PartResult }) {
  const glow = r?.lit ? 0.6 + (r.brightness ?? 0) * 3 : 0;
  return (
    <group>
      <Board w={0.18} d={0.1} />
      <group rotation={[0, part.reversed ? Math.PI : 0, 0]}>
        <mesh position={[0, 0.075, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.016, 0.03, 20]} />
          <meshStandardMaterial color="#ef4444" emissive="#ff2d2d" emissiveIntensity={glow} transparent opacity={0.85} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <sphereGeometry args={[0.016, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#ef4444" emissive="#ff2d2d" emissiveIntensity={glow} transparent opacity={0.85} toneMapped={false} />
        </mesh>
        {/* anode (longer leg) on the -x side, cathode on +x; a flat on the cathode side of the rim */}
        <mesh position={[-0.035, 0.045, 0.015]} rotation={[0, 0, -0.9]}>
          <cylinderGeometry args={[0.002, 0.002, 0.08, 6]} />
          <meshStandardMaterial color="#d1d5db" metalness={0.9} />
        </mesh>
        <mesh position={[0.03, 0.047, 0.015]} rotation={[0, 0, 0.95]}>
          <cylinderGeometry args={[0.002, 0.002, 0.065, 6]} />
          <meshStandardMaterial color="#d1d5db" metalness={0.9} />
        </mesh>
      </group>
      {r?.lit && <pointLight position={[0, 0.1, 0]} color="#ff4d4d" intensity={0.6 + r.brightness} distance={0.6} decay={2} />}
    </group>
  );
}

function SwitchModel({ part, onToggle }: { part: Part; onToggle: () => void }) {
  const hinge = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (hinge.current) hinge.current.rotation.z = THREE.MathUtils.damp(hinge.current.rotation.z, part.closed ? 0 : 1.05, 10, dt);
  });
  return (
    <group>
      <mesh position={[0, 0.015, 0]} castShadow>
        <boxGeometry args={[0.3, 0.03, 0.11]} />
        <meshStandardMaterial color="#7c4a1e" roughness={0.6} />
      </mesh>
      <group
        ref={hinge}
        position={[-0.055, 0.055, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
      >
        <mesh position={[0.07, 0, 0]}>
          <boxGeometry args={[0.14, 0.006, 0.018]} />
          <meshStandardMaterial color="#b87333" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0.15, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.045, 14]} />
          <meshStandardMaterial color="#111827" />
        </mesh>
        <mesh position={[0.08, 0, 0]} visible={false}>
          <boxGeometry args={[0.2, 0.05, 0.06]} />
        </mesh>
      </group>
    </group>
  );
}

function FuseModel({ part }: { part: Part }) {
  return (
    <group>
      <Board w={0.2} d={0.07} />
      <mesh position={[0, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.014, 0.014, 0.1, 20]} />
        <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.4} roughness={0.05} depthWrite={false} />
      </mesh>
      {[-0.055, 0.055].map((x) => (
        <mesh key={x} position={[x, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.016, 0.016, 0.02, 20]} />
          <meshStandardMaterial color="#d1d5db" metalness={0.9} />
        </mesh>
      ))}
      {part.blown ? (
        <>
          {[-0.03, 0.03].map((x) => (
            <mesh key={x} position={[x, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.0015, 0.0015, 0.03, 6]} />
              <meshStandardMaterial color="#1f2937" />
            </mesh>
          ))}
          <mesh position={[0, 0.045, 0]}>
            <sphereGeometry args={[0.012, 12, 8]} />
            <meshStandardMaterial color="#374151" transparent opacity={0.7} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, 0.045, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.0015, 0.0015, 0.09, 6]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} />
        </mesh>
      )}
    </group>
  );
}

function MeterModel({ part, r }: { part: Part; r?: PartResult }) {
  const isAm = part.kind === "ammeter";
  const reading = r ? (isAm ? fmtA(r.current) : fmtV(r.voltage)) : "--";
  const tex = useLabelTexture([reading, isAm ? "AMMETER  A" : "VOLTMETER  V"], { bg: "#0b1220", fg: isAm ? "#fde047" : "#86efac" });
  return (
    <group>
      <mesh position={[0, 0.055, 0]} castShadow>
        <boxGeometry args={[0.16, 0.11, 0.12]} />
        <meshStandardMaterial color={isAm ? "#f59e0b" : "#16a34a"} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.07, 0.0605]}>
        <planeGeometry args={[0.13, 0.065]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.111, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.13, 0.08]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function PartModel({ part, result, onToggleSwitch }: { part: Part; result?: PartResult; onToggleSwitch: () => void }) {
  switch (part.kind) {
    case "battery":
      return <BatteryModel part={part} />;
    case "bulb":
      return <BulbModel r={result} />;
    case "resistor":
      return <ResistorModel part={part} />;
    case "rheostat":
      return <RheostatModel part={part} />;
    case "led":
      return <LedModel part={part} r={result} />;
    case "switch":
      return <SwitchModel part={part} onToggle={onToggleSwitch} />;
    case "fuse":
      return <FuseModel part={part} />;
    case "ammeter":
    case "voltmeter":
      return <MeterModel part={part} r={result} />;
  }
}
