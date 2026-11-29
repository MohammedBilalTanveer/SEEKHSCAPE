/**
 * Giza plateau in 3D: real terrain (Terrain Tiles, ~28 m grid, footprints levelled), monuments placed at
 * published coordinates, CC0 PBR stone textures and HDRI daylight. Two views:
 *  - "today": present heights, Khafre's surviving top casing, Menkaure's remaining granite courses;
 *  - "old-kingdom": reconstruction with full casing. The apex is shown as an "unknown" marker, never a capstone.
 */
import { Html, Line, OrbitControls } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { loadTerrain, type Terrain } from "../../features/geography/terrain";
import { AREAS, causewayLine, gizaGround, PYRAMIDS, pyramidLook, SITE_MARKERS, SPHINX, toLocal, VIEWPOINTS, type GizaView, type PyramidSpec } from "../../features/history/egypt/giza";
import { SceneLoader, SkyLighting, usePbr } from "../world/realism";
import { CameraRig, Hotspot } from "./EgyptScenes";

type Ground = ReturnType<typeof gizaGround>;

/** Square frustum aligned to the cardinal directions, flat-shaded so each face catches the sun. */
function frustumGeometry(base: number, fullHeight: number, y0: number, y1: number) {
  const r = (y: number) => (base / Math.SQRT2) * (1 - y / fullHeight);
  const g = new THREE.CylinderGeometry(Math.max(r(y1), 0.001), r(y0), y1 - y0, 4, 1, false, Math.PI / 4);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  g.dispose();
  return flat;
}

function Band({ p, y0, y1, tex, color, tile }: { p: PyramidSpec; y0: number; y1: number; tex: Parameters<typeof usePbr>[0]; color: string; tile: number }) {
  const slant = Math.hypot(p.base / 2, p.heightOriginal);
  const pbr = usePbr(tex, [Math.max(1, (p.base * 4) / tile), Math.max(1, ((y1 - y0) / p.heightOriginal) * (slant / tile))]);
  const geo = useMemo(() => frustumGeometry(p.base, p.heightOriginal, y0, y1), [p, y0, y1]);
  return (
    <mesh geometry={geo} position={[0, (y0 + y1) / 2, 0]} castShadow receiveShadow>
      <meshStandardMaterial {...pbr} color={color} roughness={0.92} normalScale={new THREE.Vector2(1.2, 1.2)} />
    </mesh>
  );
}

function PyramidModel({ p, view, ground }: { p: PyramidSpec; view: GizaView; ground: Ground }) {
  const [x, z] = toLocal(...p.lonlat);
  const look = pyramidLook(p, view);
  const top = look.height;
  const bands: { y0: number; y1: number; tex: Parameters<typeof usePbr>[0]; color: string; tile: number }[] = [];
  const granite = Math.min(look.graniteBand, top);
  if (granite > 0) bands.push({ y0: 0, y1: granite, tex: "granite_wall", color: "#c79a8e", tile: 6 });
  if (view === "old-kingdom") {
    bands.push({ y0: granite, y1: top - 0.5, tex: "sandstone_cracks", color: "#f4ead4", tile: 18 });
  } else {
    const caseFrom = look.casingTopFraction > 0 ? p.heightOriginal * (1 - look.casingTopFraction) : top;
    bands.push({ y0: granite, y1: Math.min(caseFrom, top), tex: "large_sandstone_blocks", color: "#e2cfa8", tile: 7 });
    if (caseFrom < top) bands.push({ y0: caseFrom, y1: top, tex: "sandstone_cracks", color: "#efe3c8", tile: 14 });
  }
  return (
    <group position={[x, ground.baseOf(p.id), z]}>
      {bands.map((b) => (
        <Band key={`${b.y0}-${b.tex}`} p={p} {...b} />
      ))}
      {look.apexUnknown && (
        <group position={[0, top, 0]}>
          <mesh>
            <octahedronGeometry args={[2.2, 0]} />
            <meshBasicMaterial color="#be123c" wireframe />
          </mesh>
          <Html position={[0, -14, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
            <div className="whitespace-nowrap rounded bg-rose-900/85 px-1.5 py-0.5 text-[10px] font-semibold text-rose-50">Apex / pyramidion: unknown</div>
          </Html>
        </group>
      )}
    </group>
  );
}

function SphinxModel({ ground }: { ground: Ground }) {
  const [x, z] = toLocal(...SPHINX.lonlat);
  const pbr = usePbr("sandstone_cracks", [3, 1]);
  const mat = <meshStandardMaterial {...pbr} color="#d7b47c" roughness={0.95} />;
  const y = ground.elevation(x, z) - 4; // carved into a quarry hollow below the plateau surface
  // Faces east (+x). Body length 73 m overall, about 20 m high, 19 m wide (simplified block form).
  return (
    <group position={[x, y, z]}>
      <mesh position={[-8, 5, 0]} castShadow receiveShadow>
        <boxGeometry args={[46, 10, 15]} />
        {mat}
      </mesh>
      <mesh position={[16, 14, 0]} castShadow>
        <boxGeometry args={[9, 12, 9]} />
        {mat}
      </mesh>
      <mesh position={[16, 20.5, 0]} castShadow>
        <boxGeometry args={[6, 3, 12]} />
        {mat}
      </mesh>
      {[-4.5, 4.5].map((dz) => (
        <mesh key={dz} position={[26, 2, dz]} castShadow>
          <boxGeometry args={[21, 4, 4.5]} />
          {mat}
        </mesh>
      ))}
      {/* enclosure walls of the quarry hollow */}
      <mesh position={[0, 4, 0]} receiveShadow>
        <boxGeometry args={[80, 0.5, 36]} />
        <meshStandardMaterial {...pbr} color="#c9a46e" />
      </mesh>
    </group>
  );
}

function Causeway({ ground }: { ground: Ground }) {
  const [a, b] = causewayLine();
  const pbr = usePbr("sandstone_blocks_08", [40, 1]);
  const granite = usePbr("granite_wall", [4, 2]);
  const ya = ground.elevation(...a) + 0.8;
  const yb = ground.elevation(...b) + 0.8;
  const A = new THREE.Vector3(a[0], ya, a[1]);
  const B = new THREE.Vector3(b[0], yb, b[1]);
  const len = A.distanceTo(B);
  const mid = A.clone().lerp(B, 0.5);
  const yaw = Math.atan2(-(B.z - A.z), B.x - A.x);
  const pitch = Math.asin((B.y - A.y) / len);
  return (
    <>
      <mesh position={mid} rotation={[0, yaw, pitch, "YZX"]} castShadow receiveShadow>
        <boxGeometry args={[len, 1.6, 5]} />
        <meshStandardMaterial {...pbr} color="#e0cca2" />
      </mesh>
      {/* Valley Temple beside the Sphinx (granite-faced; simplified block, approximate size) */}
      <mesh position={[b[0] + 5, ground.elevation(...b) + 6, b[1] + 22]} castShadow receiveShadow>
        <boxGeometry args={[45, 12, 45]} />
        <meshStandardMaterial {...granite} color="#b59088" />
      </mesh>
      {/* Mortuary temple on Khafre's east side (simplified block) */}
      <mesh position={[a[0] - 18, ground.elevation(...a) + 4, a[1]]} castShadow receiveShadow>
        <boxGeometry args={[40, 8, 60]} />
        <meshStandardMaterial {...pbr} color="#d8c39a" />
      </mesh>
    </>
  );
}

function Mastabas({ ground }: { ground: Ground }) {
  const pbr = usePbr("sandstone_blocks_08", [2, 1]);
  const items = useMemo(() => {
    const out: [number, number][] = [];
    for (const area of [AREAS.westField, AREAS.eastField]) {
      const [x0, z0, x1, z1] = area.rect;
      for (let x = x0 + 18; x < x1 - 10; x += 34) for (let z = z0 + 14; z < z1 - 10; z += 26) out.push([x, z]);
    }
    return out;
  }, []);
  return (
    <>
      {items.map(([x, z]) => (
        <mesh key={`${x}:${z}`} position={[x, ground.elevation(x, z) + 2.5, z]} castShadow receiveShadow>
          <boxGeometry args={[22, 5, 11]} />
          <meshStandardMaterial {...pbr} color="#dcc9a3" />
        </mesh>
      ))}
    </>
  );
}

function Outline({ rect, ground, color, label }: { rect: [number, number, number, number]; ground: Ground; color: string; label: string }) {
  const [x0, z0, x1, z1] = rect;
  const pts = useMemo(() => {
    const out: [number, number, number][] = [];
    const corners: [number, number][] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = corners[i];
      const [bx, bz] = corners[i + 1];
      for (let t = 0; t <= 1; t += 0.1) out.push([ax + (bx - ax) * t, ground.elevation(ax + (bx - ax) * t, az + (bz - az) * t) + 1.5, az + (bz - az) * t]);
    }
    return out;
  }, [x0, z0, x1, z1, ground]);
  return (
    <>
      <Line points={pts} color={color} lineWidth={2.5} dashed dashSize={12} gapSize={8} />
      <Html position={[(x0 + x1) / 2, ground.elevation((x0 + x1) / 2, (z0 + z1) / 2) + 12, (z0 + z1) / 2]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="w-44 rounded bg-ink-900/80 px-1.5 py-0.5 text-center text-[10px] text-warm">{label}</div>
      </Html>
    </>
  );
}

function GroundMesh({ ground }: { ground: Ground }) {
  const { x0, x1, z0, z1 } = ground.extent;
  const w = x1 - x0;
  const d = z1 - z0;
  const pbr = usePbr("aerial_sand", [w / 40, d / 40]);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(w, d, 180, 160);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + (x0 + x1) / 2;
      const z = pos.getZ(i) + (z0 + z1) / 2;
      pos.setY(i, ground.elevation(x, z));
    }
    g.computeVertexNormals();
    return g;
  }, [ground, w, d, x0, x1, z0, z1]);
  return (
    <mesh geometry={geo} position={[(x0 + x1) / 2, 0, (z0 + z1) / 2]} receiveShadow>
      <meshStandardMaterial {...pbr} color="#fff3dc" roughness={1} />
    </mesh>
  );
}

function NorthArrowAndScale({ ground }: { ground: Ground }) {
  const at: [number, number] = [620, -420];
  const y = ground.elevation(...at) + 2;
  return (
    <group>
      <Line points={[[at[0], y, at[1] + 60], [at[0], y, at[1] - 60]]} color="#0f172a" lineWidth={4} />
      <Line points={[[at[0] - 18, y, at[1] - 38], [at[0], y, at[1] - 60], [at[0] + 18, y, at[1] - 38]]} color="#0f172a" lineWidth={4} />
      <Html position={[at[0], y + 8, at[1] - 75]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="rounded bg-white/90 px-1.5 text-xs font-bold text-slate-900">N</div>
      </Html>
      <Line points={[[at[0] - 50, y, at[1] + 110], [at[0] + 50, y, at[1] + 110]]} color="#0f172a" lineWidth={4} />
      <Html position={[at[0], y + 8, at[1] + 125]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
        <div className="whitespace-nowrap rounded bg-white/90 px-1.5 text-[10px] font-semibold text-slate-900">100 m</div>
      </Html>
    </group>
  );
}

function GizaContent({ terrain, view, selected, visited, onSelect, viewpoint }: GizaWorldProps & { terrain: Terrain }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const ground = useMemo(() => gizaGround(terrain), [terrain]);
  const site = SITE_MARKERS.find((s) => s.id === selected);
  const { eye, target } = useMemo(() => {
    if (site) {
      const gy = ground.elevation(...site.at);
      const big = PYRAMIDS.find((p) => p.id === site.id);
      const r = big ? big.base * 1.4 + 60 : 180;
      return { eye: new THREE.Vector3(site.at[0] + r * 0.8, gy + (big ? big.heightOriginal * 0.9 : 90), site.at[1] + r), target: new THREE.Vector3(site.at[0], gy + (big ? big.heightOriginal / 3 : 5), site.at[1]) };
    }
    const vp = VIEWPOINTS.find((v) => v.id === viewpoint) ?? VIEWPOINTS[0];
    const gy = ground.elevation(vp.target[0], vp.target[2]);
    return { eye: new THREE.Vector3(vp.eye[0], gy + vp.eye[1], vp.eye[2]), target: new THREE.Vector3(vp.target[0], gy + vp.target[1], vp.target[2]) };
  }, [site, viewpoint, ground]);

  const [a, b] = causewayLine();
  return (
    <>
      <SkyLighting intensity={0.9} />
      <directionalLight
        position={[900, 1100, 500]}
        intensity={3.4}
        color="#fff4e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-1200}
        shadow-camera-right={1200}
        shadow-camera-top={1200}
        shadow-camera-bottom={-1200}
        shadow-camera-far={4000}
        shadow-bias={-0.0002}
        shadow-normalBias={3}
      />
      <fog attach="fog" args={["#d9cdb8", 1800, 5200]} />
      <GroundMesh ground={ground} />
      {PYRAMIDS.map((p) => (
        <PyramidModel key={`${p.id}-${view}`} p={p} view={view} ground={ground} />
      ))}
      <SphinxModel ground={ground} />
      <Causeway ground={ground} />
      <Mastabas ground={ground} />
      <Outline rect={AREAS.lostCity.rect} ground={ground} color="#9a3412" label={AREAS.lostCity.label} />
      <NorthArrowAndScale ground={ground} />
      {SITE_MARKERS.map((s) => {
        const p = PYRAMIDS.find((x) => x.id === s.id);
        const lift = p ? pyramidLook(p, view).height + 22 : s.id === "sphinx" ? 34 : 26;
        const at = s.id === "causeway" ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : s.at;
        return <Hotspot key={s.id} size={5} position={[at[0], ground.elevation(at[0], at[1]) + lift, at[1]]} label={s.approximate ? `${s.label} (approx.)` : s.label} active={selected === s.id} visited={visited.has(s.id)} onClick={() => onSelect(s.id)} />;
      })}
      <OrbitControls ref={controls} makeDefault enablePan maxPolarAngle={1.48} minDistance={40} maxDistance={3200} />
      <CameraRig eye={eye} target={target} controls={controls} />
    </>
  );
}

export interface GizaWorldProps {
  view: GizaView;
  selected: string | null;
  visited: Set<string>;
  onSelect: (id: string) => void;
  viewpoint: string;
}

export function GizaWorld(props: GizaWorldProps) {
  const [terrain, setTerrain] = useState<Terrain | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadTerrain("giza").then(setTerrain, () => setFailed(true));
  }, []);
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 45, near: 1, far: 9000, position: [900, 600, 1400] }} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
      <color attach="background" args={["#d9cdb8"]} />
      <Suspense fallback={<SceneLoader label="Loading Giza terrain, stone textures and sky" />}>
        {terrain ? <GizaContent terrain={terrain} {...props} /> : failed ? <Html center><div className="rounded bg-white p-2 text-sm">The Giza terrain could not load. Use the site list.</div></Html> : <SceneLoader label="Loading Giza terrain" />}
      </Suspense>
    </Canvas>
  );
}
