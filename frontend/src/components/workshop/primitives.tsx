/** Store-agnostic 3D building blocks: clickable terminal posts and curved tube wires. */
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";

export type V3 = [number, number, number];

export function TerminalPost({
  position,
  label,
  cap,
  pending,
  target,
  connected,
  onClick,
}: {
  position: V3;
  label: string;
  cap?: string;
  pending: boolean;
  target: boolean;
  connected: boolean;
  onClick: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ring.current) ring.current.scale.setScalar(pending || target ? 1 + Math.sin(clock.elapsedTime * 6) * 0.15 : 1);
  });
  const ringColor = pending ? "#f59e0b" : hovered ? "#3b82f6" : target ? "#93c5fd" : connected ? "#10b981" : "#94a3b8";
  const handlers = {
    onClick: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      onClick();
    },
    onPointerOver: (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setHovered(true);
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      setHovered(false);
      document.body.style.cursor = "auto";
    },
  };
  return (
    <group position={position}>
      <mesh {...handlers} castShadow>
        <cylinderGeometry args={[0.016, 0.02, 0.036, 18]} />
        <meshStandardMaterial color={cap ?? "#c9a227"} metalness={cap ? 0.2 : 0.9} roughness={0.3} />
      </mesh>
      <mesh {...handlers} visible={false}>
        <sphereGeometry args={[0.042, 8, 8]} />
      </mesh>
      <mesh ref={ring} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.024, 0.032, 28]} />
        <meshBasicMaterial color={ringColor} toneMapped={false} />
      </mesh>
      {(hovered || pending) && (
        <Html position={[0, 0.065, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: "none" }}>
          <div className="whitespace-nowrap rounded-md bg-slate-900/90 px-2 py-1 text-xs font-medium text-white shadow">
            {label}
            {pending ? " (selected)" : ""}
          </div>
        </Html>
      )}
    </group>
  );
}

export function CurveWire({
  from,
  to,
  color,
  selected,
  flow,
  onSelect,
}: {
  from: V3;
  to: V3;
  color: string;
  selected: boolean;
  /** 1 = charges move from->to, -1 = to->from, 0 = no current. Speed scales with |current|. */
  flow: number;
  onSelect: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const dots = useRef<(THREE.Mesh | null)[]>([]);
  const curve = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const span = a.distanceTo(b);
    const mid = a.clone().lerp(b, 0.5);
    mid.y = Math.max(a.y, b.y) + 0.05 + span * 0.18;
    mid.z += 0.03 + span * 0.05;
    return new THREE.CatmullRomCurve3([a, a.clone().add(new THREE.Vector3(0, 0.035, 0)), mid, b.clone().add(new THREE.Vector3(0, 0.035, 0)), b]);
  }, [from, to]);
  useFrame(({ clock }) => {
    dots.current.forEach((dot, i) => {
      if (!dot) return;
      dot.visible = flow !== 0;
      if (!flow) return;
      const speed = Math.min(0.6, 0.12 + Math.abs(flow) * 0.25);
      const t = (clock.elapsedTime * speed + i / 4) % 1;
      dot.position.copy(curve.getPointAt(flow > 0 ? t : 1 - t));
    });
  });
  return (
    <group>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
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
        <tubeGeometry args={[curve, 56, selected ? 0.008 : 0.006, 8, false]} />
        <meshStandardMaterial color={selected ? "#f59e0b" : color} roughness={0.45} emissive={selected || hovered ? "#f59e0b" : "#000000"} emissiveIntensity={selected ? 0.5 : hovered ? 0.25 : 0} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(m) => (dots.current[i] = m)} visible={false}>
          <sphereGeometry args={[0.008, 8, 6]} />
          <meshBasicMaterial color="#fde047" toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

/** Canvas texture for a small LCD-style label or meter display. */
export function useLabelTexture(lines: string[], opts: { bg?: string; fg?: string; w?: number; h?: number } = {}) {
  const { bg = "#0b1220", fg = "#7dd3fc", w = 256, h = 128 } = opts;
  const text = lines.join("\n");
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const rows = text.split("\n");
    rows.forEach((row, i) => {
      ctx.font = i === 0 ? `bold ${Math.round(h / (rows.length > 1 ? 3 : 2.2))}px monospace` : `${Math.round(h / 6)}px sans-serif`;
      ctx.fillText(row, w / 2, (h / (rows.length + 1)) * (i + 1));
    });
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [text, bg, fg, w, h]);
}
