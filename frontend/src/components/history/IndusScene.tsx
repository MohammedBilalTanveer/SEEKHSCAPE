/** Simplified, evidence-labelled reconstruction of part of Mohenjo-daro (site-specific; Dholavira has its own scene). */
import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { SceneLoader, SkyLighting, usePbr, WorldBox } from "../world/realism";
import { Hotspot, SceneCanvas } from "./EgyptScenes";

const brickTex = (() => {
  let t: THREE.Texture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#b5653d";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(90,40,20,0.55)";
    for (let y = 0; y < 128; y += 16) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(128, y);
      ctx.stroke();
      // 1:2 brick faces in stretcher bond
      for (let x = (y / 16) % 2 ? 16 : 0; x < 128; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 16);
        ctx.stroke();
      }
    }
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    return t;
  };
})();

export interface IndusSpot {
  id: string;
  label: string;
  pos: [number, number, number];
  facts: string[];
  view: [number, number, number];
}

export const INDUS_SPOTS: IndusSpot[] = [
  { id: "citadel", label: "Citadel mound (west)", pos: [-38, 10, 0], facts: ["citadel", "model"], view: [-10, 30, 40] },
  { id: "bath", label: "Great Bath", pos: [-40, 9, -6], facts: ["bath", "bath_use"], view: [-30, 18, 8] },
  { id: "granary", label: "So-called 'Granary' / Great Hall", pos: [-30, 9, 12], facts: ["granary"], view: [-18, 18, 26] },
  { id: "street", label: "Main street (grid plan)", pos: [12, 2, 0], facts: ["grid", "bricks"], view: [30, 14, 22] },
  { id: "drain", label: "Covered street drain", pos: [16, 1, 8], facts: ["drains"], view: [22, 6, 16] },
  { id: "house", label: "Courtyard house with well", pos: [26, 5, -12], facts: ["wells", "bricks"], view: [36, 14, -2] },
  { id: "seal", label: "Seal (artefact)", pos: [4.5, 2.4, 20], facts: ["seals", "script"], view: [6, 4, 24] },
  { id: "weights", label: "Cubical weights (artefact)", pos: [6.5, 2.4, 20], facts: ["weights"], view: [8, 4, 24] },
  { id: "beads", label: "Carnelian beads (artefact)", pos: [8.5, 2.4, 20], facts: ["trade"], view: [10, 4, 24] },
  { id: "pottery", label: "Painted pottery (artefact)", pos: [10.5, 2.6, 20], facts: ["model"], view: [12, 4, 24] },
];

/** Fired-brick masonry: CC0 brick texture at real-world scale (one texture tile = 2 m). */
function BrickBox({ size, position, color = "#c27a4f" }: { size: [number, number, number]; position: [number, number, number]; color?: string }) {
  const pbr = usePbr("red_bricks_04");
  return (
    <mesh position={position} castShadow receiveShadow>
      <WorldBox args={size} tile={2} />
      <meshStandardMaterial {...pbr} color={color} roughness={0.95} />
    </mesh>
  );
}

function House({ x, z, s = 8 }: { x: number; z: number; s?: number }) {
  const h = 3.2;
  const t = 0.6;
  return (
    <group position={[x, 0, z]}>
      <BrickBox size={[s, h, t]} position={[0, h / 2, -s / 2]} />
      <BrickBox size={[s, h, t]} position={[0, h / 2, s / 2]} />
      <BrickBox size={[t, h, s]} position={[-s / 2, h / 2, 0]} />
      <BrickBox size={[t, h, s * 0.6]} position={[s / 2, h / 2, -s * 0.2]} />
      {/* rooms around a courtyard (internal walls inferred) */}
      <BrickBox size={[s * 0.4, h * 0.9, t]} position={[-s * 0.3, h * 0.45, -s * 0.1]} color="#b87048" />
    </group>
  );
}

function Drain({ from, to, covered }: { from: [number, number]; to: [number, number]; covered: boolean }) {
  const water = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (water.current?.map) water.current.map.offset.y = -clock.elapsedTime * 0.4;
  });
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const ang = Math.atan2(to[0] - from[0], to[1] - from[1]);
  const waterTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 16;
    c.height = 64;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#3b6f8f";
    ctx.fillRect(0, 0, 16, 64);
    ctx.fillStyle = "#7fb3d1";
    for (let y = 0; y < 64; y += 16) ctx.fillRect(4, y, 8, 3);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, len / 2);
    return t;
  }, [len]);
  return (
    <group position={[(from[0] + to[0]) / 2, 0, (from[1] + to[1]) / 2]} rotation={[0, ang, 0]}>
      <BrickBox size={[0.3, 0.6, len]} position={[-0.45, 0.2, 0]} color="#a8613c" />
      <BrickBox size={[0.3, 0.6, len]} position={[0.45, 0.2, 0]} color="#a8613c" />
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.6, len]} />
        <meshStandardMaterial ref={water} map={waterTex} />
      </mesh>
      {covered &&
        Array.from({ length: Math.floor(len / 1.4) }, (_, i) => (
          <mesh key={i} position={[0, 0.55, -len / 2 + 0.7 + i * 1.4]} castShadow>
            <boxGeometry args={[1.3, 0.15, 1.2]} />
            <meshStandardMaterial color="#9c5a37" roughness={0.9} />
          </mesh>
        ))}
    </group>
  );
}

function Artefacts() {
  const seal = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#d9d2c3";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#5c5244";
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 116, 116);
    ctx.fillStyle = "#5c5244";
    // simplified animal motif (a one-horned animal, as on 'unicorn' seals) + sign-like marks
    ctx.beginPath();
    ctx.ellipse(66, 80, 30, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(34, 86, 6, 22);
    ctx.fillRect(86, 86, 6, 22);
    ctx.beginPath();
    ctx.moveTo(92, 72);
    ctx.lineTo(112, 52);
    ctx.lineTo(96, 76);
    ctx.fill();
    ctx.font = "bold 20px serif";
    ctx.fillText("ᛘ ◊ ‖ ∪", 18, 34);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <group>
      <mesh position={[7.5, 1, 20]} castShadow receiveShadow>
        <boxGeometry args={[8, 2, 2.5]} />
        <meshStandardMaterial color="#8a6a4a" />
      </mesh>
      <mesh position={[4.5, 2.08, 20]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.8, 0.8]} />
        <meshStandardMaterial map={seal} />
      </mesh>
      {[0.5, 0.35, 0.25, 0.18].map((s, i) => (
        <mesh key={s} position={[5.9 + i * 0.6, 2 + s / 2, 20]} castShadow>
          <boxGeometry args={[s, s, s]} />
          <meshStandardMaterial color="#cbbf9f" roughness={0.6} />
        </mesh>
      ))}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} position={[8 + i * 0.13, 2.08, 20 + Math.sin(i / 1.5) * 0.25]}>
          <capsuleGeometry args={[0.05, 0.12, 4, 8]} />
          <meshStandardMaterial color="#c2410c" roughness={0.3} />
        </mesh>
      ))}
      <mesh position={[10.5, 2.5, 20]} castShadow>
        <latheGeometry args={[[0.01, 0.25, 0.38, 0.3, 0.18, 0.22].map((r, i) => new THREE.Vector2(r, i * 0.17)), 20]} />
        <meshStandardMaterial color="#9a3412" roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function CameraTo({ view, target, controls }: { view: [number, number, number]; target: [number, number, number]; controls: React.RefObject<OrbitControlsImpl> }) {
  const { camera } = useThree();
  const goal = useMemo(() => new THREE.Vector3(...view), [view]);
  const tgt = useMemo(() => new THREE.Vector3(...target), [target]);
  const moving = useRef(true);
  useEffect(() => {
    moving.current = true;
  }, [goal, tgt]);
  useFrame((_, dt) => {
    if (!moving.current || !controls.current) return;
    const k = 1 - Math.exp(-dt * 3);
    camera.position.lerp(goal, k);
    controls.current.target.lerp(tgt, k);
    controls.current.update();
    if (camera.position.distanceTo(goal) < 0.05) moving.current = false;
  });
  return null;
}

type IndusProps = { selected: string | null; visited: Set<string>; onSelect: (id: string) => void; covered: boolean; plan: boolean };

/** Mohenjo-daro (not Dholavira or Harappa): citadel mound to the west, lower town to the east. */
export function IndusScene(props: IndusProps) {
  return (
    <SceneCanvas background="#f1dcb8" fog={[150, 400]}>
      <Suspense fallback={<SceneLoader label="Loading Mohenjo-daro" />}>
        <IndusContent {...props} />
      </Suspense>
    </SceneCanvas>
  );
}

function IndusContent({ selected, visited, onSelect, covered, plan }: IndusProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  const spot = INDUS_SPOTS.find((s) => s.id === selected);
  const view: [number, number, number] = plan ? [0, 120, 0.1] : spot ? spot.view : [70, 55, 70];
  const target: [number, number, number] = plan ? [0, 0, 0] : spot ? spot.pos : [0, 0, 0];
  const houses: [number, number][] = [];
  for (const x of [22, 32, 42]) for (const z of [-28, -12, 12, 28]) houses.push([x, z]);
  return (
    <>
      <SkyLighting intensity={0.6} />
      <hemisphereLight args={["#fff7e6", "#a98458", 0.9]} />
      <directionalLight position={[60, 90, 40]} intensity={2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-80} shadow-camera-right={80} shadow-camera-top={80} shadow-camera-bottom={-80} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial color="#cfae80" roughness={1} />
      </mesh>
      {/* Citadel mound (west) with the Great Bath and the 'granary' platform */}
      <BrickBox size={[34, 6, 50]} position={[-38, 3, 0]} color="#b06a42" />
      <group position={[-40, 6, -6]}>
        <BrickBox size={[18, 1.2, 13]} position={[0, 0.6, 0]} />
        <mesh position={[0, 0.7, 0]}>
          <boxGeometry args={[12, 0.6, 7]} />
          <meshStandardMaterial color="#2f6f8f" transparent opacity={0.85} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position={[0, 0, s * 4.4]}>
            {[0, 1, 2].map((i) => (
              <BrickBox key={i} size={[3, 0.3, 0.6]} position={[0, 1.2 - i * 0.3, -s * i * 0.5]} color="#a35f3a" />
            ))}
          </group>
        ))}
      </group>
      {Array.from({ length: 6 }, (_, i) => (
        <BrickBox key={i} size={[3, 2.5, 3]} position={[-34 + (i % 3) * 4, 7.25, 8 + Math.floor(i / 3) * 4]} color="#a85f39" />
      ))}
      {/* Lower town (east): grid streets, houses, wells, drains */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[25, 0.02, 0]}>
        <planeGeometry args={[40, 76]} />
        <meshStandardMaterial color="#c49b6c" />
      </mesh>
      {houses.map(([x, z]) => (
        <House key={`${x}${z}`} x={x} z={z} />
      ))}
      {houses.slice(0, 6).map(([x, z]) => (
        <mesh key={`w${x}${z}`} position={[x + 1.5, 0.5, z + 1.5]}>
          <cylinderGeometry args={[0.7, 0.7, 1, 16]} />
          <meshStandardMaterial map={brickTex()} color="#b8714a" />
        </mesh>
      ))}
      <Drain from={[16, -36]} to={[16, 36]} covered={covered} />
      <Drain from={[16, 4]} to={[46, 4]} covered={covered} />
      <Artefacts />
      {INDUS_SPOTS.map((s) => (
        <Hotspot key={s.id} size={s.id === "seal" || s.id === "weights" || s.id === "beads" || s.id === "pottery" ? 0.25 : 1.2} position={[s.pos[0], s.pos[1] + (s.pos[1] < 3 ? 1 : 4), s.pos[2]]} label={s.label} active={selected === s.id} visited={visited.has(s.id)} onClick={() => onSelect(s.id)} />
      ))}
      <OrbitControls ref={controls} makeDefault maxPolarAngle={1.45} minDistance={3} maxDistance={260} />
      <CameraTo view={view} target={target} controls={controls} />
    </>
  );
}
