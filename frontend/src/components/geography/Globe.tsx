/** Interactive 3D globe drawn from bundled Natural Earth data (no map tiles, no API keys). */
import { Html, OrbitControls, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { SceneLoader } from "../world/realism";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { CONTINENT_COLORS, COUNTRIES, GANGA_POINTS, INDIA_REGIONS, MONSOON_ARROWS, RIVERS, unwrap, type LonLat } from "../../features/geography/geoData";

export interface Layers {
  borders: boolean;
  continents: boolean;
  rivers: boolean;
  regions: boolean;
  monsoon: boolean;
  graticule: boolean;
}

export type Selection =
  | { type: "country"; id: string; name: string; continent: string }
  | { type: "region"; id: string; name: string }
  | { type: "river"; name: string }
  | { type: "point"; id: string; name: string }
  | null;

const W = 2048;
const H = 1024;
const px = ([lon, lat]: LonLat): [number, number] => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];

export function lonLatToVec(lon: number, lat: number, r = 1): THREE.Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

export function vecToLonLat(v: THREE.Vector3): LonLat {
  const n = v.clone().normalize();
  const lat = 90 - (Math.acos(n.y) * 180) / Math.PI;
  let lon = (Math.atan2(n.z, -n.x) * 180) / Math.PI - 180;
  if (lon < -180) lon += 360;
  return [lon, lat];
}

const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

function drawRings(ctx: CanvasRenderingContext2D, rings: LonLat[][], fill: string | null, stroke: string | null, lw = 1) {
  for (const ring of rings) {
    const u = unwrap(ring);
    for (const off of [-360, 0, 360]) {
      ctx.beginPath();
      u.forEach(([lon, lat], i) => {
        const [x, y] = px([lon + off, lat]);
        if (i) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    }
  }
}

function useEarthTexture(layers: Layers, selection: Selection) {
  const canvas = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    return c;
  }, []);
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [canvas]);
  const selKey = selection ? `${selection.type}:${"id" in selection ? selection.id : selection.name}` : "";
  useEffect(() => {
    // Transparent overlay layer: political/physiographic vectors are kept OFF the base imagery.
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, W, H);
    for (const c of COUNTRIES) {
      const sel = selection?.type === "country" && selection.id === c.id;
      const fill = sel ? "rgba(245,158,11,0.55)" : layers.continents ? hexA(CONTINENT_COLORS[c.continent] ?? "#c9b68a", 0.3) : null;
      drawRings(ctx, c.rings, fill, layers.borders ? "rgba(255,248,235,0.7)" : null, 1.2);
    }
    if (layers.regions)
      for (const r of INDIA_REGIONS) {
        const sel = selection?.type === "region" && selection.id === r.id;
        ctx.globalAlpha = sel ? 0.95 : 0.7;
        drawRings(ctx, [r.ring], sel ? "#f59e0b" : r.color, "rgba(30,30,30,0.6)", 1.5);
        ctx.globalAlpha = 1;
      }
    if (layers.graticule) {
      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1;
      for (let lon = -180; lon <= 180; lon += 30) {
        ctx.beginPath();
        ctx.moveTo(px([lon, 90])[0], 0);
        ctx.lineTo(px([lon, -90])[0], H);
        ctx.stroke();
      }
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        ctx.moveTo(0, px([0, lat])[1]);
        ctx.lineTo(W, px([0, lat])[1]);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(255,230,120,0.6)";
      for (const lat of [0, 23.44, -23.44]) {
        ctx.setLineDash(lat === 0 ? [] : [10, 8]);
        ctx.beginPath();
        ctx.moveTo(0, px([0, lat])[1]);
        ctx.lineTo(W, px([0, lat])[1]);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    texture.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layers.borders, layers.continents, layers.regions, layers.graticule, selKey, canvas, texture]);
  return texture;
}

function LineOnGlobe({ points, color, radius = 1.003, width = 2 }: { points: LonLat[]; color: string; radius?: number; width?: number }) {
  const obj = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(points.map(([lon, lat]) => lonLatToVec(lon, lat, radius)));
    const mat = new THREE.LineBasicMaterial({ color, linewidth: width });
    return new THREE.Line(geo, mat);
  }, [points, color, radius, width]);
  return <primitive object={obj} />;
}

function MonsoonArrows() {
  const group = useRef<THREE.Group>(null);
  const curves = useMemo(
    () => MONSOON_ARROWS.map((pts) => new THREE.CatmullRomCurve3(pts.map(([lon, lat], i) => lonLatToVec(lon, lat, 1.03 + Math.sin((i / (pts.length - 1)) * Math.PI) * 0.02)))),
    [],
  );
  const dots = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    dots.current.forEach((d, i) => {
      if (!d) return;
      const c = curves[i % curves.length];
      d.position.copy(c.getPointAt(((clock.elapsedTime * 0.25 + i * 0.37) % 1 + 1) % 1));
    });
  });
  return (
    <group ref={group}>
      {curves.map((c, i) => (
        <mesh key={i}>
          <tubeGeometry args={[c, 40, 0.004, 6, false]} />
          <meshBasicMaterial color="#93c5fd" transparent opacity={0.8} />
        </mesh>
      ))}
      {Array.from({ length: curves.length * 3 }, (_, i) => (
        <mesh key={`d${i}`} ref={(m) => (dots.current[i] = m)}>
          <sphereGeometry args={[0.012, 8, 6]} />
          <meshBasicMaterial color="#e0f2fe" />
        </mesh>
      ))}
      <Html position={lonLatToVec(64, 9, 1.08).toArray()} center>
        <div className="whitespace-nowrap rounded bg-sky-900/80 px-2 py-0.5 text-[11px] font-semibold text-white">SW monsoon (Jun-Sep): Arabian Sea branch</div>
      </Html>
      <Html position={lonLatToVec(88, 9, 1.08).toArray()} center>
        <div className="whitespace-nowrap rounded bg-sky-900/80 px-2 py-0.5 text-[11px] font-semibold text-white">Bay of Bengal branch</div>
      </Html>
    </group>
  );
}

function FocusCamera({ focus, controls }: { focus: LonLat | null; controls: React.RefObject<OrbitControlsImpl> }) {
  const { camera } = useThree();
  const goal = useRef<THREE.Vector3 | null>(null);
  useEffect(() => {
    if (focus) goal.current = lonLatToVec(focus[0], focus[1], 2.2);
  }, [focus]);
  useFrame((_, dt) => {
    if (!goal.current) return;
    camera.position.lerp(goal.current, 1 - Math.exp(-dt * 2.5));
    controls.current?.update();
    if (camera.position.distanceTo(goal.current) < 0.01) goal.current = null;
  });
  return null;
}

/** Base Earth imagery: Natural Earth II (public domain) natural-colour shaded relief, bundled locally. */
function EarthSurface({ onPointerDown, onClick }: { onPointerDown: (e: ThreeEvent<PointerEvent>) => void; onClick: (e: ThreeEvent<MouseEvent>) => void }) {
  const base = useTexture("/assets/geography/earth_ne2_4096.jpg");
  base.colorSpace = THREE.SRGBColorSpace;
  base.anisotropy = 8;
  return (
    <mesh onPointerDown={onPointerDown} onClick={onClick}>
      <sphereGeometry args={[1, 128, 96]} />
      <meshStandardMaterial map={base} roughness={0.92} metalness={0} />
    </mesh>
  );
}

export function Globe({ layers, selection, activeRiver, focus, onPick, onPoint }: { layers: Layers; selection: Selection; activeRiver: string | null; focus: LonLat | null; onPick: (ll: LonLat) => void; onPoint: (id: string) => void }) {
  const texture = useEarthTexture(layers, selection);
  const controls = useRef<OrbitControlsImpl>(null);
  const down = useRef<[number, number] | null>(null);
  const selectedRiver = activeRiver;
  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    // Ignore drags (rotating the globe)
    if (down.current && Math.hypot(e.clientX - down.current[0], e.clientY - down.current[1]) > 5) return;
    onPick(vecToLonLat(e.point));
  };
  return (
    <Canvas camera={{ position: lonLatToVec(80, 20, 2.6).toArray(), fov: 45, near: 0.01, far: 100 }} dpr={[1, 2]}>
      <color attach="background" args={["#020617"]} />
      <ambientLight intensity={1.4} />
      <directionalLight position={[5, 3, 5]} intensity={0.6} />
      <Suspense fallback={<SceneLoader label="Loading Earth imagery" />}>
        <EarthSurface onPointerDown={(e) => (down.current = [e.clientX, e.clientY])} onClick={click} />
      </Suspense>
      {/* separate vector overlay layer (borders, regions, selection, grid) */}
      <mesh scale={1.0015} raycast={() => null}>
        <sphereGeometry args={[1, 128, 96]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} />
      </mesh>
      {/* restrained atmosphere rim */}
      <mesh scale={1.025} raycast={() => null}>
        <sphereGeometry args={[1, 48, 32]} />
        <meshBasicMaterial color="#9cc7f0" transparent opacity={0.06} side={THREE.BackSide} />
      </mesh>
      {layers.rivers &&
        RIVERS.flatMap((r) =>
          r.lines.map((line, i) => <LineOnGlobe key={`${r.name}-${i}`} points={line} color={selectedRiver === r.name ? "#fbbf24" : "#7dd3fc"} radius={selectedRiver === r.name ? 1.005 : 1.003} />),
        )}
      {layers.monsoon && <MonsoonArrows />}
      {selectedRiver === "Ganga (Ganges)" &&
        [GANGA_POINTS.source, GANGA_POINTS.mouth].map((p) => (
          <Html key={p.id} position={lonLatToVec(p.lonlat[0], p.lonlat[1], 1.01).toArray()} center>
            <button onClick={() => onPoint(p.id)} className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-semibold text-white shadow">
              {p.id === "ganga-source" ? "▲ Source" : "▼ Mouth"}
            </button>
          </Html>
        ))}
      <OrbitControls ref={controls} makeDefault enablePan={false} minDistance={1.25} maxDistance={4.5} rotateSpeed={0.5} zoomSpeed={0.6} />
      <FocusCamera focus={focus} controls={controls} />
    </Canvas>
  );
}

/** Accessible 2D fallback: equirectangular SVG map with the same picking behaviour. */
export function FlatMap({ layers, selection, onPick }: { layers: Layers; selection: Selection; onPick: (ll: LonLat) => void }) {
  const toPath = (rings: LonLat[][]) =>
    rings
      .map((r) =>
        r
          .map(([lon, lat], i) => `${i ? "L" : "M"}${(lon + 180).toFixed(1)},${(90 - lat).toFixed(1)}`)
          .join("") + "Z",
      )
      .join("");
  return (
    <svg
      viewBox="0 0 360 180"
      className="h-full w-full bg-sky-900"
      role="img"
      aria-label="Flat world map (2D fallback). Click a place to select it."
      onClick={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        onPick([((e.clientX - r.left) / r.width) * 360 - 180, 90 - ((e.clientY - r.top) / r.height) * 180]);
      }}
    >
      {COUNTRIES.map((c) => (
        <path key={c.id} d={toPath(c.rings)} fill={selection?.type === "country" && selection.id === c.id ? "#f59e0b" : layers.continents ? CONTINENT_COLORS[c.continent] : "#cbb58a"} stroke={layers.borders ? "#5b4636" : "none"} strokeWidth={0.15} />
      ))}
      {layers.regions && INDIA_REGIONS.map((r) => <path key={r.id} d={toPath([r.ring])} fill={r.color} opacity={0.75} stroke="#222" strokeWidth={0.1} />)}
      {layers.rivers && RIVERS.flatMap((r) => r.lines.map((l, i) => <path key={`${r.name}${i}`} d={l.map(([lon, lat], j) => `${j ? "L" : "M"}${lon + 180},${90 - lat}`).join("")} fill="none" stroke={selection?.type === "river" && selection.name === r.name ? "#fbbf24" : "#7dd3fc"} strokeWidth={0.4} />))}
    </svg>
  );
}
