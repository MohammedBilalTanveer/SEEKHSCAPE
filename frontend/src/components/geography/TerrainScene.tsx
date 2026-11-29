/**
 * Regional 3D terrain built from real elevation data (see features/geography/terrain.ts).
 * Scene units: 1 unit = 10 km horizontally; vertical = metres / 10 000 x exaggeration.
 */
import { Html, OrbitControls, useTexture } from "@react-three/drei";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { RIVERS, type LonLat } from "../../features/geography/geoData";
import { elevationColor, sampleElevation, type Terrain } from "../../features/geography/terrain";
import { SceneLoader } from "../world/realism";

export type ColourMode = "imagery" | "elevation" | "hillshade";

function frame(t: Terrain) {
  const { west, east, south, north } = t.meta.bounds;
  const cLon = (west + east) / 2;
  const cLat = (south + north) / 2;
  const kx = (111.32 * Math.cos((cLat * Math.PI) / 180)) / 10;
  const kz = 110.574 / 10;
  return {
    cLon,
    cLat,
    widthU: (east - west) * kx,
    depthU: (north - south) * kz,
    toXZ: (lon: number, lat: number): [number, number] => [(lon - cLon) * kx, -(lat - cLat) * kz],
    toLonLat: (x: number, z: number): LonLat => [cLon + x / kx, cLat - z / kz],
  };
}

/** Lambertian hillshade (sun from the north-west, 45 degrees up) per grid cell, 0..1. */
export function hillshade(t: Terrain): Float32Array {
  const { width: w, height: h } = t.meta;
  const cell = t.meta.grid_spacing_m_approx || 1000;
  const out = new Float32Array(w * h);
  const az = (315 * Math.PI) / 180;
  const alt = (45 * Math.PI) / 180;
  const at = (x: number, y: number) => Math.max(0, t.heights[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dzdx = (at(x + 1, y) - at(x - 1, y)) / (2 * cell);
      const dzdy = (at(x, y + 1) - at(x, y - 1)) / (2 * cell);
      const slope = Math.atan(Math.hypot(dzdx, dzdy) * 3);
      const aspect = Math.atan2(dzdy, -dzdx);
      const v = Math.cos(alt) * Math.cos(slope) + Math.sin(alt) * Math.sin(slope) * Math.cos(az - aspect);
      out[y * w + x] = Math.max(0, Math.min(1, v));
    }
  return out;
}

function useSurfaceTexture(t: Terrain, mode: ColourMode, imagery: THREE.Texture) {
  return useMemo(() => {
    const { width: w, height: h } = t.meta;
    const shade = hillshade(t);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    let base: Uint8ClampedArray | null = null;
    if (mode === "imagery") {
      ctx.drawImage(imagery.image as CanvasImageSource, 0, 0, w, h);
      base = ctx.getImageData(0, 0, w, h).data;
    }
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const m = t.heights[i];
      const s = 0.55 + 0.6 * shade[i];
      let rgb: [number, number, number];
      if (m <= 0) rgb = mode === "imagery" && base ? [base[i * 4], base[i * 4 + 1], base[i * 4 + 2]] : [38, 84, 124];
      else if (mode === "elevation") rgb = elevationColor(m).map((v) => v * s) as [number, number, number];
      else if (mode === "hillshade") rgb = [215 * s, 210 * s, 200 * s];
      else rgb = [base![i * 4] * s, base![i * 4 + 1] * s, base![i * 4 + 2] * s];
      img.data.set([...rgb.map((v) => Math.min(255, v)), 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [t, mode, imagery]);
}

function TerrainMesh({ t, mode, exaggeration, onPick }: { t: Terrain; mode: ColourMode; exaggeration: number; onPick?: (ll: LonLat, m: number | null) => void }) {
  const imagery = useTexture(`/assets/geography/terrain/${t.meta.id}.jpg`);
  const f = frame(t);
  const map = useSurfaceTexture(t, mode, imagery);
  const geometry = useMemo(() => {
    const { width: w, height: h } = t.meta;
    const g = new THREE.PlaneGeometry(f.widthU, f.depthU, w - 1, h - 1);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < w * h; i++) pos.setY(i, (Math.max(0, t.heights[i]) / 10000) * exaggeration);
    pos.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }, [t, exaggeration, f.widthU, f.depthU]);
  return (
    <mesh
      geometry={geometry}
      receiveShadow
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        const ll = f.toLonLat(e.point.x, e.point.z);
        onPick?.(ll, sampleElevation(t, ll[0], ll[1]));
      }}
    >
      <meshStandardMaterial map={map} roughness={0.95} metalness={0} />
    </mesh>
  );
}

function DrapedLine({ t, points, color, exaggeration, width = 2, lift = 0.05 }: { t: Terrain; points: LonLat[]; color: string; exaggeration: number; width?: number; lift?: number }) {
  const f = frame(t);
  const obj = useMemo(() => {
    const pts = points.map(([lon, lat]) => {
      const [x, z] = f.toXZ(lon, lat);
      const m = Math.max(0, sampleElevation(t, lon, lat) ?? 0);
      return new THREE.Vector3(x, (m / 10000) * exaggeration + lift, z);
    });
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, linewidth: width }));
  }, [points, color, exaggeration, width, lift, t, f]);
  return <primitive object={obj} />;
}

export interface TerrainSceneProps {
  terrain: Terrain;
  mode: ColourMode;
  exaggeration: number;
  showRivers: boolean;
  showLabels: boolean;
  transect: { a: LonLat; b: LonLat } | null;
  picks: LonLat[];
  onPick?: (ll: LonLat, m: number | null) => void;
  labels?: { lonlat: LonLat; text: string }[];
}

export function TerrainScene({ terrain, mode, exaggeration, showRivers, showLabels, transect, picks, onPick, labels = [] }: TerrainSceneProps) {
  const f = frame(terrain);
  const { west, east, south, north } = terrain.meta.bounds;
  const rivers = useMemo(
    () =>
      RIVERS.flatMap((r) =>
        r.lines
          .map((line) => line.filter(([lon, lat]) => lon >= west && lon <= east && lat >= south && lat <= north))
          .filter((l) => l.length > 1)
          .map((l) => ({ name: r.name, points: l })),
      ),
    [west, east, south, north],
  );
  const [camKey, setCamKey] = useState(0);
  useEffect(() => setCamKey((k) => k + 1), [terrain.meta.id]);
  const span = Math.max(f.widthU, f.depthU);
  const transectPts = useMemo(() => (transect ? Array.from({ length: 80 }, (_, i) => [transect.a[0] + ((transect.b[0] - transect.a[0]) * i) / 79, transect.a[1] + ((transect.b[1] - transect.a[1]) * i) / 79] as LonLat) : null), [transect]);

  return (
    <Canvas key={camKey} shadows camera={{ position: [0, span * 0.55, span * 0.62], fov: 45, near: 0.1, far: span * 10 }} dpr={[1, 1.75]} gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>
      <color attach="background" args={["#0b1220"]} />
      <hemisphereLight args={["#e8f1ff", "#2a2015", 0.9]} />
      <directionalLight position={[-span, span, -span * 0.6]} intensity={1.4} />
      <Suspense fallback={<SceneLoader label="Loading terrain" />}>
        <TerrainMesh t={terrain} mode={mode} exaggeration={exaggeration} onPick={onPick} />
        {showRivers && rivers.map((r, i) => <DrapedLine key={`${r.name}${i}`} t={terrain} points={r.points} color="#38bdf8" exaggeration={exaggeration} />)}
        {transectPts && <DrapedLine t={terrain} points={transectPts} color="#f59e0b" exaggeration={exaggeration} lift={0.25} />}
        {showLabels &&
          labels.map((l) => {
            const [x, z] = f.toXZ(l.lonlat[0], l.lonlat[1]);
            const m = Math.max(0, sampleElevation(terrain, l.lonlat[0], l.lonlat[1]) ?? 0);
            return (
              <Html key={l.text} position={[x, (m / 10000) * exaggeration + 1.5, z]} center zIndexRange={[5, 0]}>
                <div className="whitespace-nowrap rounded bg-ink-900/80 px-1.5 py-0.5 text-[11px] font-semibold text-warm">{l.text}</div>
              </Html>
            );
          })}
        {picks.map((p, i) => {
          const [x, z] = f.toXZ(p[0], p[1]);
          const m = Math.max(0, sampleElevation(terrain, p[0], p[1]) ?? 0);
          return (
            <mesh key={i} position={[x, (m / 10000) * exaggeration + 0.6, z]}>
              <sphereGeometry args={[span / 250, 12, 8]} />
              <meshBasicMaterial color={i === 0 ? "#f59e0b" : "#ef4444"} />
            </mesh>
          );
        })}
      </Suspense>
      <OrbitControls makeDefault maxPolarAngle={1.35} minDistance={span * 0.08} maxDistance={span * 1.6} />
    </Canvas>
  );
}

/** SVG elevation profile with units and the vertical exaggeration stated. */
export function ProfileChart({ points, title }: { points: { km: number; m: number }[]; title: string }) {
  if (points.length < 2) return null;
  const W = 300;
  const H = 120;
  const maxKm = points[points.length - 1].km;
  const maxM = Math.max(100, ...points.map((p) => p.m));
  const minM = Math.min(0, ...points.map((p) => p.m));
  const sx = (km: number) => 30 + (km / maxKm) * (W - 40);
  const sy = (m: number) => H - 18 - ((m - minM) / (maxM - minM)) * (H - 30);
  const d = points.map((p, i) => `${i ? "L" : "M"}${sx(p.km).toFixed(1)},${sy(p.m).toFixed(1)}`).join("");
  const ve = Math.round(maxKm * 1000 / (W - 40) / ((maxM - minM) / (H - 30)));
  return (
    <figure className="card-paper">
      <figcaption className="text-xs font-semibold text-slate-800">{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" role="img" aria-label={`Elevation profile. Highest point ${maxM} metres over ${Math.round(maxKm)} kilometres.`}>
        <path d={`${d}L${sx(maxKm)},${sy(minM)}L${sx(0)},${sy(minM)}Z`} fill="#c8a16a" opacity={0.35} />
        <path d={d} fill="none" stroke="#7c4a1e" strokeWidth={1.5} />
        <line x1={30} x2={W - 10} y1={H - 18} y2={H - 18} stroke="#64748b" strokeWidth={0.5} />
        <text x={2} y={sy(maxM) + 3} fontSize={8} fill="#334155">{maxM} m</text>
        <text x={2} y={H - 18} fontSize={8} fill="#334155">{minM} m</text>
        <text x={30} y={H - 4} fontSize={8} fill="#334155">0 km</text>
        <text x={W - 50} y={H - 4} fontSize={8} fill="#334155">{Math.round(maxKm)} km</text>
      </svg>
      <p className="text-[11px] text-slate-600">
        Heights in metres above mean sea level (as supplied by the data). Vertical exaggeration in this chart: about {ve.toLocaleString()}x. Resampled data: individual peaks are smoothed.
      </p>
    </figure>
  );
}
