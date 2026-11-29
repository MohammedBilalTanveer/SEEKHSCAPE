/** Procedural, clearly simplified reconstructions for the Ancient Egypt module. No external assets. */
import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { openIntervals, PYRAMID, ROOMS, SEGMENTS, STATIONS, type P2 } from "../../features/history/egypt/pyramidData";
import { SceneLoader, usePbr, WorldBox } from "../world/realism";

// ---------------------------------------------------------------------------------------- textures
function canvasTex(key: string, draw: (c: CanvasRenderingContext2D) => void, repeat: [number, number] = [1, 1]) {
  const cache = canvasTex as unknown as { m?: Map<string, THREE.Texture> };
  cache.m ??= new Map();
  const hit = cache.m.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  cache.m.set(key, t);
  return t;
}
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const blocks = (base: string, line: string) => (ctx: CanvasRenderingContext2D) => {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rnd() * 0.06})`;
    ctx.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    for (let x = (y / 32) % 2 ? 0 : 32; x < 256; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 32);
      ctx.stroke();
    }
  }
};
export const limestone = () => canvasTex("limestone", blocks("#d9c7a1", "rgba(120,95,60,0.35)"), [2, 2]);
const sand = () =>
  canvasTex(
    "sand",
    (ctx) => {
      ctx.fillStyle = "#e3c58f";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 4000; i++) {
        ctx.fillStyle = `rgba(150,110,60,${rnd() * 0.12})`;
        ctx.fillRect(rnd() * 256, rnd() * 256, 2, 1);
      }
    },
    [30, 30],
  );

// ---------------------------------------------------------------------------------------- shared
export function Hotspot({ position, label, active, visited, onClick, size = 1 }: { position: [number, number, number]; label: string; active: boolean; visited: boolean; onClick: () => void; size?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => ref.current && ref.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 3) * 0.12));
  // Screenshot mode for producing marketing previews: <html data-capture="clean"> hides hotspot markers.
  if (typeof document !== "undefined" && document.documentElement.dataset.capture === "clean") return null;
  return (
    <group position={position}>
      <mesh
        ref={ref}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "auto")}
      >
        <sphereGeometry args={[size, 16, 12]} />
        <meshBasicMaterial color={active ? "#f59e0b" : visited ? "#10b981" : "#2563eb"} toneMapped={false} />
      </mesh>
      <Html position={[0, size * 2.2, 0]} center zIndexRange={[5, 0]}>
        <button
          onClick={onClick}
          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold shadow ${active ? "bg-amber-500 text-white" : "bg-white/90 text-slate-800"}`}
        >
          {visited ? "✓ " : ""}
          {label}
        </button>
      </Html>
    </group>
  );
}

export function CameraRig({ eye, target, controls }: { eye: THREE.Vector3; target: THREE.Vector3; controls: React.RefObject<OrbitControlsImpl> }) {
  const { camera } = useThree();
  const moving = useRef(true);
  useEffect(() => {
    moving.current = true;
  }, [eye, target]);
  useFrame((_, dt) => {
    if (!moving.current || !controls.current) return;
    const k = 1 - Math.exp(-dt * 3);
    camera.position.lerp(eye, k);
    controls.current.target.lerp(target, k);
    controls.current.update();
    if (camera.position.distanceTo(eye) < 0.05) moving.current = false;
  });
  return null;
}

export function SceneCanvas({ children, background = "#f2e2c4", fog }: { children: ReactNode; background?: string; fog?: [number, number] }) {
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 50, near: 0.1, far: 4000, position: [120, 80, 160] }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
      <color attach="background" args={[background]} />
      {fog && <fog attach="fog" args={[background, fog[0], fog[1]]} />}
      {children}
    </Canvas>
  );
}

// ---------------------------------------------------------------------------------------- Giza
function Pyramid({ base, height, position }: { base: number; height: number; position: [number, number, number] }) {
  const tex = limestone();
  return (
    <mesh position={[position[0], height / 2, position[2]]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
      <coneGeometry args={[base / Math.SQRT2, height, 4, 1]} />
      <meshStandardMaterial map={tex} color="#e8d5ad" roughness={0.9} flatShading />
    </mesh>
  );
}

export const GIZA_SITES = [
  { id: "great", label: "Great Pyramid (Khufu)", pos: [0, 0, 0] as [number, number, number], base: 230, height: 146.6, facts: ["khufu", "size", "unesco"] },
  { id: "khafre", label: "Pyramid of Khafre", pos: [-310, 0, 330] as [number, number, number], base: 215, height: 136, facts: ["giza_group"] },
  { id: "menkaure", label: "Pyramid of Menkaure", pos: [-560, 0, 700] as [number, number, number], base: 103, height: 65, facts: ["giza_group"] },
  { id: "sphinx", label: "Great Sphinx", pos: [180, 0, 520] as [number, number, number], base: 0, height: 0, facts: ["sphinx"] },
  { id: "workers", label: "Workers' town area (approximate)", pos: [-200, 0, 1100] as [number, number, number], base: 0, height: 0, facts: ["workers", "ramps", "merer"] },
];

function Sphinx({ position }: { position: [number, number, number] }) {
  const m = <meshStandardMaterial color="#cfae79" roughness={0.95} flatShading />;
  return (
    <group position={position} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 6, 0]} castShadow>
        <boxGeometry args={[57, 12, 14]} />
        {m}
      </mesh>
      <mesh position={[24, 16, 0]} castShadow>
        <boxGeometry args={[10, 12, 9]} />
        {m}
      </mesh>
      <mesh position={[38, 3, -4]} castShadow>
        <boxGeometry args={[22, 4, 4]} />
        {m}
      </mesh>
      <mesh position={[38, 3, 4]} castShadow>
        <boxGeometry args={[22, 4, 4]} />
        {m}
      </mesh>
    </group>
  );
}

export function GizaScene({ selected, visited, onSelect }: { selected: string | null; visited: Set<string>; onSelect: (id: string) => void }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const site = GIZA_SITES.find((s) => s.id === selected);
  const eye = useMemo(() => (site ? new THREE.Vector3(site.pos[0] + 260, 150, site.pos[2] + 260) : new THREE.Vector3(500, 520, 1250)), [site]);
  const target = useMemo(() => (site ? new THREE.Vector3(site.pos[0], Math.max(10, site.height / 3), site.pos[2]) : new THREE.Vector3(-250, 0, 450)), [site]);
  return (
    <SceneCanvas background="#f6dfb5" fog={[1500, 4000]}>
      <hemisphereLight args={["#fff7e6", "#c9a46b", 0.8]} />
      <directionalLight position={[600, 900, 300]} intensity={2.2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-1200} shadow-camera-right={1200} shadow-camera-top={1200} shadow-camera-bottom={-1200} shadow-camera-far={3000} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6000, 6000]} />
        <meshStandardMaterial map={sand()} roughness={1} />
      </mesh>
      {GIZA_SITES.filter((s) => s.base).map((s) => (
        <Pyramid key={s.id} base={s.base} height={s.height} position={s.pos} />
      ))}
      <Sphinx position={GIZA_SITES[3].pos} />
      {GIZA_SITES.map((s) => (
        <Hotspot key={s.id} size={7} position={[s.pos[0], (s.height || 20) + 14, s.pos[2]]} label={s.label} active={selected === s.id} visited={visited.has(s.id)} onClick={() => onSelect(s.id)} />
      ))}
      {/* compass */}
      <Html position={[400, 2, -300]} center>
        <div className="rounded bg-white/80 px-2 py-0.5 text-xs font-bold text-slate-800">N ↑ (schematic layout)</div>
      </Html>
      <OrbitControls ref={controls} makeDefault enablePan maxPolarAngle={1.45} minDistance={80} maxDistance={2500} />
      <CameraRig eye={eye} target={target} controls={controls} />
    </SceneCanvas>
  );
}

// ---------------------------------------------------------------------------------------- Pyramid interior
/** Map section (x north, y up) to scene coordinates (x east-west lateral = 0, z = -north). */
const S = (p: P2, lateral = 0): THREE.Vector3 => new THREE.Vector3(lateral, p[1], -p[0]);
const WALL = 0.6; // slab thickness (m) for solid interior walls

/** Section-view stand-in for a passage: one solid box along the segment. */
function PassageBox({ from, to, width, height, mat }: { from: P2; to: P2; width: number; height: number; mat: THREE.Material }) {
  const a = S(from);
  const b = S(to);
  const len = a.distanceTo(b);
  const midp = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, height / 2, 0));
  const angle = Math.atan2(-(b.y - a.y), b.z - a.z);
  return (
    <mesh position={midp} rotation={[angle, 0, 0]} material={mat}>
      <boxGeometry args={[width, height, len]} />
    </mesh>
  );
}

const TiledBox = ({ args }: { args: [number, number, number] }) => <WorldBox args={args} tile={1.6} />;

/** Walkable passage built from solid slabs: floor, ceiling and two walls, textured on their faces. */
function SolidPassage({ from, to, width, height, mats }: { from: P2; to: P2; width: number; height: number; mats: { floor: THREE.Material; wall: THREE.Material } }) {
  return (
    <>
      {openIntervals(from, to, height).map(([t0, t1]) => {
        const f: P2 = [from[0] + (to[0] - from[0]) * t0, from[1] + (to[1] - from[1]) * t0];
        const e: P2 = [from[0] + (to[0] - from[0]) * t1, from[1] + (to[1] - from[1]) * t1];
        const a = S(f);
        const b = S(e);
        const len = a.distanceTo(b);
        const angle = Math.atan2(-(b.y - a.y), b.z - a.z);
        return (
          <group key={t0} position={a.clone().lerp(b, 0.5)} rotation={[angle, 0, 0]}>
            <mesh position={[0, -WALL / 2, 0]} material={mats.floor} receiveShadow>
              <TiledBox args={[width + 2 * WALL, WALL, len]} />
            </mesh>
            <mesh position={[0, height + WALL / 2, 0]} material={mats.wall}>
              <TiledBox args={[width + 2 * WALL, WALL, len]} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * (width / 2 + WALL / 2), height / 2, 0]} material={mats.wall}>
                <TiledBox args={[WALL, height, len]} />
              </mesh>
            ))}
          </group>
        );
      })}
    </>
  );
}

/** Grand Gallery from solid slabs: a 2.06 m floor, vertical lower walls, seven corbelled courses and a roof. */
function SolidGallery({ from, to, mats }: { from: P2; to: P2; mats: { floor: THREE.Material; wall: THREE.Material } }) {
  const a = S(from);
  const b = S(to);
  const len = a.distanceTo(b);
  const angle = Math.atan2(-(b.y - a.y), b.z - a.z);
  const courses = 7;
  const inner = (i: number) => 1.03 - (i + 1) * 0.07; // half-width of corbel course i
  return (
    <group position={a.clone().lerp(b, 0.5)} rotation={[angle, 0, 0]}>
      <mesh position={[0, -WALL / 2, 0]} material={mats.floor} receiveShadow>
        <TiledBox args={[2.06 + 2 * WALL, WALL, len]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (1.03 + WALL / 2), 1.2, 0]} material={mats.wall}>
            <TiledBox args={[WALL, 2.4, len]} />
          </mesh>
          {Array.from({ length: courses }, (_, i) => (
            <mesh key={i} position={[s * (inner(i) + WALL / 2), 2.4 + i * 0.89 + 0.45, 0]} material={mats.wall}>
              <TiledBox args={[WALL, 0.9, len]} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 2.4 + courses * 0.89 + WALL / 2, 0]} material={mats.wall}>
        <TiledBox args={[2 * inner(courses - 1) + 2 * WALL, WALL, len]} />
      </mesh>
    </group>
  );
}

/** Chamber from solid slabs. North and south walls have a floor-level doorway on the centre line. */
function SolidRoom({ room, mat, floor }: { room: (typeof ROOMS)[number]; mat: THREE.Material; floor: THREE.Material }) {
  const [ns, ew, h] = room.size;
  const pos = S(room.center);
  const door = { w: 1.1, h: 1.25 };
  const endWall = (z: number) => (
    <group position={[0, 0, z]}>
      {[-1, 1].map((s) => {
        const w = (ew - door.w) / 2 + WALL;
        return (
          <mesh key={s} position={[s * (door.w / 2 + w / 2), h / 2, 0]} material={mat}>
            <TiledBox args={[w, h, WALL]} />
          </mesh>
        );
      })}
      <mesh position={[0, door.h + (h - door.h) / 2, 0]} material={mat}>
        <TiledBox args={[door.w, h - door.h, WALL]} />
      </mesh>
    </group>
  );
  return (
    <group position={pos}>
      <mesh position={[0, -WALL / 2, 0]} material={floor} receiveShadow>
        <TiledBox args={[ew + 2 * WALL, WALL, ns + 2 * WALL]} />
      </mesh>
      {room.gabled ? (
        [-1, 1].map((s) => (
          <mesh key={s} position={[(s * ew) / 4, h * 0.6 + ew / 8, 0]} rotation={[0, 0, -s * 0.46]} material={mat}>
            <TiledBox args={[ew * 0.62, WALL, ns + 2 * WALL]} />
          </mesh>
        ))
      ) : (
        <mesh position={[0, h + WALL / 2, 0]} material={mat}>
          <TiledBox args={[ew + 2 * WALL, WALL, ns + 2 * WALL]} />
        </mesh>
      )}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (ew / 2 + WALL / 2), h / 2, 0]} material={mat}>
          <TiledBox args={[WALL, room.gabled ? h * 0.6 + ew / 4 : h, ns]} />
        </mesh>
      ))}
      {endWall(-ns / 2 - WALL / 2)}
      {endWall(ns / 2 + WALL / 2)}
      {room.id === "kings" && (
        <mesh position={[-ew / 2 + 1.8, 0.53, 0]} material={mat} castShadow>
          <TiledBox args={[0.98, 1.05, 2.28]} />
        </mesh>
      )}
    </group>
  );
}

function SectionRoom({ room, mat }: { room: (typeof ROOMS)[number]; mat: THREE.Material }) {
  const [ns, ew, h] = room.size;
  return (
    <mesh position={S(room.center).add(new THREE.Vector3(0, h / 2, 0))} material={mat}>
      <boxGeometry args={[ew, h, ns]} />
    </mesh>
  );
}

function useInteriorMaterials() {
  const blocks = usePbr("sandstone_blocks_08", [1, 1]);
  const granitePbr = usePbr("granite_wall", [0.8, 0.8]);
  const rock = usePbr("rock_face", [0.6, 0.6]);
  const floorPbr = usePbr("sandstone_cracks", [0.7, 0.7]);
  return useMemo(() => {
    const std = (p: { map: THREE.Texture; normalMap: THREE.Texture }, color: string, roughness = 0.88) => new THREE.MeshStandardMaterial({ ...p, color, roughness });
    return {
      limestone: std(blocks, "#efe2c4"),
      granite: std(granitePbr, "#d2aaa2", 0.6),
      bedrock: std(rock, "#c0a684"),
      floor: std(floorPbr, "#e6d6b4"),
      ghost: new THREE.MeshStandardMaterial({ color: "#f59e0b", transparent: true, opacity: 0.85 }),
      route: new THREE.MeshStandardMaterial({ color: "#2563eb", emissive: "#1d4ed8", emissiveIntensity: 0.4 }),
      uncertain: new THREE.MeshStandardMaterial({ color: "#a855f7", transparent: true, opacity: 0.35, depthWrite: false }),
      shaft: new THREE.MeshStandardMaterial({ color: "#64748b", transparent: true, opacity: 0.6 }),
    };
  }, [blocks, granitePbr, rock, floorPbr]);
}

export interface PyramidSceneProps {
  mode: "section" | "walk";
  station: string;
  visited: Set<string>;
  onStation: (id: string) => void;
  showVoids?: boolean;
}

export function PyramidScene(props: PyramidSceneProps) {
  const section = props.mode === "section";
  return (
    <SceneCanvas background={section ? "#f3e6cc" : "#140f0a"}>
      <Suspense fallback={<SceneLoader label="Loading stone textures" />}>
        <PyramidContent {...props} />
      </Suspense>
    </SceneCanvas>
  );
}

function PyramidContent({ mode, station, visited, onStation, showVoids = false }: PyramidSceneProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  const mats = useInteriorMaterials();
  const st = STATIONS.find((s) => s.id === station) ?? STATIONS[0];
  const eye = useMemo(() => (mode === "walk" ? S(st.eye, st.eyeLat ?? 0.15).add(new THREE.Vector3(0, 0.45, 0)) : new THREE.Vector3(260, 120, 40)), [mode, st]);
  // Walk mode: orbit around a point 1.5 m ahead of the eye, so "looking around" never pushes the camera through walls.
  const lookPoint = useMemo(() => S(st.look, st.lookLat ?? 0).add(new THREE.Vector3(0, 0.6, 0)), [st]);
  const target = useMemo(() => (mode === "walk" ? eye.clone().add(lookPoint.clone().sub(eye).normalize().multiplyScalar(1.5)) : new THREE.Vector3(0, 50, 0)), [mode, eye, lookPoint]);
  const section = mode === "section";
  const walkMats = { floor: mats.floor, wall: mats.limestone };
  const roomMat = (r: (typeof ROOMS)[number]) => mats[r.material];

  return (
    <>
      <ambientLight intensity={section ? 0.7 : 0.35} />
      {!section && <hemisphereLight args={["#fff1d6", "#5c4630", 0.5]} />}
      <directionalLight position={[200, 300, 100]} intensity={section ? 1.6 : 0.15} />
      {!section && (
        <>
          {/* Modern visualisation light: the real interior is lit by electric lamps; this is not ancient lighting. */}
          <pointLight position={eye.toArray()} intensity={30} distance={40} decay={1.4} color="#ffe2b0" />
          <pointLight position={lookPoint.toArray()} intensity={14} distance={25} decay={1.6} color="#ffd59a" />
        </>
      )}
      {section && (
        <>
          <mesh position={[0, PYRAMID.height / 2, 0]} rotation={[0, Math.PI / 4, 0]}>
            <coneGeometry args={[(PYRAMID.halfBase * 2) / Math.SQRT2, PYRAMID.height, 4, 1, true]} />
            <meshStandardMaterial color="#e8d5ad" transparent opacity={0.18} depthWrite={false} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.2, 0]}>
            <planeGeometry args={[600, 600]} />
            <meshStandardMaterial color="#d8bf8c" />
          </mesh>
          <mesh position={[0, -40, 0]}>
            <boxGeometry args={[260, 80, 4]} />
            <meshStandardMaterial color="#9c8462" transparent opacity={0.35} />
          </mesh>
        </>
      )}
      {SEGMENTS.map((seg) => {
        if (section) {
          return (
            <PassageBox
              key={seg.id}
              from={seg.from}
              to={seg.to}
              width={seg.kind === "gallery" ? seg.width * 2 : Math.max(seg.width * 2, 2)}
              height={seg.kind === "gallery" ? seg.height : Math.max(seg.height, 1.6)}
              mat={seg.kind === "uncertain" ? mats.uncertain : seg.kind === "shaft" ? mats.shaft : mats.route}
            />
          );
        }
        if (seg.kind === "gallery") return <SolidGallery key={seg.id} from={seg.from} to={seg.to} mats={walkMats} />;
        if (seg.kind === "passage" || seg.kind === "tunnel")
          return <SolidPassage key={seg.id} from={seg.from} to={seg.to} width={seg.width} height={seg.height} mats={seg.id === "sub-passage" ? { floor: mats.bedrock, wall: mats.bedrock } : walkMats} />;
        if (seg.kind === "uncertain" && showVoids)
          return (
            <group key={seg.id}>
              <PassageBox from={seg.from} to={seg.to} width={seg.width} height={seg.height} mat={mats.uncertain} />
              <Html position={S(seg.from).lerp(S(seg.to), 0.5).add(new THREE.Vector3(0, seg.height + 1.5, 0)).toArray()} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
                <div className="w-48 rounded bg-violet-900/90 px-2 py-1 text-[10px] text-violet-50">{seg.label}. Detected by muon imaging; not walkable; shape shown is approximate.</div>
              </Html>
            </group>
          );
        return null;
      })}
      {ROOMS.map((r) => (section ? <SectionRoom key={r.id} room={r} mat={mats.ghost} /> : r.accessible ? <SolidRoom key={r.id} room={r} mat={roomMat(r)} floor={r.material === "granite" ? mats.granite : r.material === "bedrock" ? mats.bedrock : mats.floor} /> : null))}
      {STATIONS.map((s) => (
        <Hotspot
          key={s.id}
          size={section ? 2.5 : 0.08}
          position={(section ? S(s.look).add(new THREE.Vector3(6, 4, 0)) : S(s.look).add(new THREE.Vector3(0, 1.2, 0))).toArray() as [number, number, number]}
          label={s.label}
          active={s.id === station}
          visited={visited.has(s.id)}
          onClick={() => onStation(s.id)}
        />
      ))}
      <OrbitControls ref={controls} makeDefault enablePan={section} minDistance={section ? 20 : 0.05} maxDistance={section ? 600 : 3.5} rotateSpeed={section ? 1 : -0.4} />
      <CameraRig eye={eye} target={target} controls={controls} />
    </>
  );
}

// ---------------------------------------------------------------------------------------- Nile
export type Season = "akhet" | "peret" | "shemu";

export function NileScene({ season }: { season: Season }) {
  return (
    <SceneCanvas background="#f4dfb6" fog={[300, 900]}>
      <NileContent season={season} />
    </SceneCanvas>
  );
}

function NileContent({ season }: { season: Season }) {
  const water = useRef<THREE.Mesh>(null);
  const fieldColor = season === "akhet" ? "#6b8f9c" : season === "peret" ? "#4d8b31" : "#c9a74c";
  const target = season === "akhet" ? 1 : 0;
  const level = useRef(0);
  useFrame((_, dt) => {
    level.current = THREE.MathUtils.damp(level.current, target, 2, dt);
    if (water.current) {
      water.current.scale.x = 1 + level.current * 5.5;
      water.current.position.y = 0.2 + level.current * 0.6;
    }
  });
  const fields = useMemo(() => {
    seed = 5;
    return Array.from({ length: 60 }, () => {
      const side = rnd() > 0.5 ? 1 : -1;
      return { x: side * (16 + rnd() * 50), z: -280 + rnd() * 560, w: 10 + rnd() * 14, d: 14 + rnd() * 20 };
    });
  }, []);
  const houses = useMemo(() => {
    seed = 9;
    return Array.from({ length: 40 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (75 + rnd() * 10), z: -260 + rnd() * 520, s: 3 + rnd() * 3 }));
  }, []);
  return (
    <>
      <hemisphereLight args={["#fff7e6", "#c9a46b", 0.9]} />
      <directionalLight position={[200, 300, 100]} intensity={2} castShadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2000, 2000]} />
        <meshStandardMaterial map={sand()} />
      </mesh>
      {/* the black land: dark fertile strip along the river */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <planeGeometry args={[150, 700]} />
        <meshStandardMaterial color="#3b2f22" />
      </mesh>
      {fields.map((f, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[f.x, 0.1, f.z]}>
          <planeGeometry args={[f.w, f.d]} />
          <meshStandardMaterial color={fieldColor} />
        </mesh>
      ))}
      <mesh ref={water} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}>
        <planeGeometry args={[22, 700]} />
        <meshStandardMaterial color="#2f6f9f" transparent opacity={0.85} roughness={0.15} metalness={0.1} />
      </mesh>
      {houses.map((h, i) => (
        <mesh key={i} position={[h.x, h.s / 2, h.z]} castShadow>
          <boxGeometry args={[h.s * 1.4, h.s, h.s]} />
          <meshStandardMaterial color="#c9a675" />
        </mesh>
      ))}
      {[-120, 40, 180].map((z) => (
        <group key={z} position={[2, 0.9, z]}>
          <mesh>
            <boxGeometry args={[3, 0.8, 12]} />
            <meshStandardMaterial color="#7c5a35" />
          </mesh>
          <mesh position={[0, 4, 0]}>
            <boxGeometry args={[0.2, 7, 0.2]} />
            <meshStandardMaterial color="#5b4126" />
          </mesh>
          <mesh position={[0, 4.5, 0.6]}>
            <planeGeometry args={[0.1, 5]} />
            <meshStandardMaterial color="#f5f0e1" side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      <Html position={[0, 3, -330]} center>
        <div className="whitespace-nowrap rounded bg-white/85 px-2 py-0.5 text-xs font-semibold text-slate-800">Nile flows north → towards the Mediterranean (schematic)</div>
      </Html>
      <OrbitControls makeDefault maxPolarAngle={1.35} minDistance={60} maxDistance={900} target={[0, 0, 0]} />
      <InitCamera position={[260, 220, 320]} />
    </>
  );
}

function InitCamera({ position }: { position: [number, number, number] }) {
  const { camera } = useThree();
  useEffect(() => {
    camera.position.set(...position);
  }, [camera, position]);
  return null;
}
