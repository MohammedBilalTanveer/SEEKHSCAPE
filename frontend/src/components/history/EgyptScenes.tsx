/** Procedural, clearly simplified reconstructions for the Ancient Egypt module. No external assets. */
import { Html, OrbitControls } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { PYRAMID, ROOMS, SEGMENTS, STATIONS, type P2 } from "../../features/history/egypt/pyramidData";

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
const granite = () =>
  canvasTex(
    "granite",
    (ctx) => {
      ctx.fillStyle = "#a9878a";
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5000; i++) {
        ctx.fillStyle = ["#3f3a3d", "#d8c3c0", "#7d5e62", "#efe6e2"][Math.floor(rnd() * 4)];
        ctx.fillRect(rnd() * 256, rnd() * 256, 2, 2);
      }
    },
    [2, 2],
  );
const bedrock = () =>
  canvasTex("bedrock", (ctx) => {
    ctx.fillStyle = "#a08a6c";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = `rgba(60,45,30,${rnd() * 0.3})`;
      ctx.fillRect(rnd() * 256, rnd() * 256, 3, 3);
    }
  });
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

function CameraRig({ eye, target, controls }: { eye: THREE.Vector3; target: THREE.Vector3; controls: React.RefObject<OrbitControlsImpl> }) {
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

function PassageBox({ from, to, width, height, mat, opacity = 1 }: { from: P2; to: P2; width: number; height: number; mat: THREE.Material; opacity?: number }) {
  const a = S(from);
  const b = S(to);
  const len = a.distanceTo(b);
  const midp = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, height / 2, 0));
  const angle = Math.atan2(-(b.y - a.y), b.z - a.z);
  void opacity;
  return (
    <mesh position={midp} rotation={[angle, 0, 0]} material={mat}>
      <boxGeometry args={[width, height, len]} />
    </mesh>
  );
}

function Gallery({ from, to }: { from: P2; to: P2 }) {
  // Corbelled walls: seven layers stepping inward as they rise.
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: limestone(), color: "#e9dbbd", side: THREE.BackSide, roughness: 0.9 }), []);
  const a = S(from);
  const b = S(to);
  const len = a.distanceTo(b);
  const angle = Math.atan2(-(b.y - a.y), b.z - a.z);
  const layers = 7;
  return (
    <group position={a.clone().lerp(b, 0.5)} rotation={[angle, 0, 0]}>
      <mesh position={[0, 1.2, 0]} material={mat}>
        <boxGeometry args={[2.06, 2.4, len]} />
      </mesh>
      {Array.from({ length: layers }, (_, i) => (
        <mesh key={i} position={[0, 2.4 + i * 0.89 + 0.45, 0]} material={mat}>
          <boxGeometry args={[2.06 - (i + 1) * 0.14, 0.9, len]} />
        </mesh>
      ))}
    </group>
  );
}

function RoomBox({ room, mats, ghost }: { room: (typeof ROOMS)[number]; mats: Record<string, THREE.Material>; ghost: boolean }) {
  const [ns, ew, h] = room.size;
  const pos = S(room.center).add(new THREE.Vector3(0, h / 2, 0));
  return (
    <group position={pos}>
      <mesh material={ghost ? mats.ghost : mats[room.material]}>
        <boxGeometry args={[ew, room.gabled ? h * 0.6 : h, ns]} />
      </mesh>
      {room.gabled && (
        <mesh position={[0, h * 0.3 + h * 0.2, 0]} rotation={[0, 0, Math.PI / 4]} material={ghost ? mats.ghost : mats[room.material]}>
          <boxGeometry args={[ew * 0.7, ew * 0.7, ns]} />
        </mesh>
      )}
      {room.id === "kings" && (
        <mesh position={[-ew / 2 + 1.8, -h / 2 + 0.55, 0]} material={mats.coffer}>
          <boxGeometry args={[0.98, 1.05, 2.28]} />
        </mesh>
      )}
    </group>
  );
}

export function PyramidScene({ mode, station, visited, onStation }: { mode: "section" | "walk"; station: string; visited: Set<string>; onStation: (id: string) => void }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const mats = useMemo(() => {
    const inside = (map: THREE.Texture, color: string) => new THREE.MeshStandardMaterial({ map, color, side: THREE.BackSide, roughness: 0.85 });
    return {
      limestone: inside(limestone(), "#efe2c4"),
      granite: inside(granite(), "#c9a5a5"),
      bedrock: inside(bedrock(), "#b39b79"),
      passage: inside(limestone(), "#f1e5c8"),
      ghost: new THREE.MeshStandardMaterial({ color: "#f59e0b", transparent: true, opacity: 0.85 }),
      route: new THREE.MeshStandardMaterial({ color: "#2563eb", emissive: "#1d4ed8", emissiveIntensity: 0.4 }),
      uncertain: new THREE.MeshStandardMaterial({ color: "#a855f7", transparent: true, opacity: 0.35, depthWrite: false }),
      shaft: new THREE.MeshStandardMaterial({ color: "#64748b", transparent: true, opacity: 0.6 }),
      coffer: new THREE.MeshStandardMaterial({ map: granite(), color: "#8f6b6b", roughness: 0.6 }),
    } as Record<string, THREE.Material>;
  }, []);
  const st = STATIONS.find((s) => s.id === station) ?? STATIONS[0];
  const eye = useMemo(() => (mode === "walk" ? S(st.eye, st.eyeLat ?? 0.15).add(new THREE.Vector3(0, 0.45, 0)) : new THREE.Vector3(260, 120, 40)), [mode, st]);
  // Walk mode: orbit around a point 1.5 m ahead of the eye, so "looking around" never pushes the camera through walls.
  const lookPoint = useMemo(() => S(st.look, st.lookLat ?? 0).add(new THREE.Vector3(0, 0.6, 0)), [st]);
  const target = useMemo(
    () => (mode === "walk" ? eye.clone().add(lookPoint.clone().sub(eye).normalize().multiplyScalar(1.5)) : new THREE.Vector3(0, 50, 0)),
    [mode, eye, lookPoint],
  );
  const section = mode === "section";

  return (
    <SceneCanvas background={section ? "#f3e6cc" : "#140f0a"}>
      <ambientLight intensity={section ? 0.7 : 1.1} />
      {!section && <hemisphereLight args={["#fff1d6", "#5c4630", 0.9]} />}
      <directionalLight position={[200, 300, 100]} intensity={section ? 1.6 : 0.2} />
      {!section && (
        <>
          <pointLight position={eye.toArray()} intensity={45} distance={60} decay={1.2} color="#ffe2b0" />
          <pointLight position={lookPoint.toArray()} intensity={20} distance={30} decay={1.5} color="#ffd59a" />
        </>
      )}
      {section && (
        <>
          {/* Translucent pyramid shell, cut along the section plane */}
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
      {SEGMENTS.map((seg) =>
        seg.kind === "gallery" ? (
          section ? (
            <PassageBox key={seg.id} from={seg.from} to={seg.to} width={seg.width * 2} height={seg.height} mat={mats.route} />
          ) : (
            <Gallery key={seg.id} from={seg.from} to={seg.to} />
          )
        ) : (
          (section || seg.kind === "passage" || seg.kind === "tunnel") && (
            <PassageBox
              key={seg.id}
              from={seg.from}
              to={seg.to}
              width={section ? Math.max(seg.width * 2, 2) : seg.width}
              height={section ? Math.max(seg.height, 1.6) : seg.height}
              mat={seg.kind === "uncertain" ? mats.uncertain : seg.kind === "shaft" ? mats.shaft : section ? mats.route : mats.passage}
            />
          )
        ),
      )}
      {ROOMS.map((r) => (section || r.accessible ? <RoomBox key={r.id} room={r} mats={mats} ghost={section} /> : null))}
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
    </SceneCanvas>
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
        <div className="rounded bg-white/85 px-2 py-0.5 text-xs font-semibold text-slate-800">Nile flows north → towards the Mediterranean (schematic)</div>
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
