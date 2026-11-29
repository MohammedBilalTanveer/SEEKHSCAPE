/**
 * Shared realism utilities: local CC0 PBR textures (Poly Haven), HDRI sky lighting and loading states.
 * All files are bundled under /public/assets; nothing is fetched from third-party URLs at runtime.
 */
import { Environment, Html, useProgress, useTexture } from "@react-three/drei";
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";

export type PbrId =
  | "large_sandstone_blocks"
  | "sandstone_cracks"
  | "sandstone_blocks_08"
  | "granite_wall"
  | "rock_face"
  | "aerial_sand"
  | "red_bricks_04"
  | "rustic_stone_wall"
  | "old_sandstone_02"
  | "dry_ground_01"
  | "wood_table_001"
  | "white_plaster_02"
  | "floor_tiles_06"
  | "rocky_terrain_02"
  | "aerial_grass_rock";

const path = (id: PbrId, map: "diffuse" | "normal") => `/assets/textures/${id}/${map}.jpg`;

/** Returns colour + normal maps for a CC0 material, tiled `repeat` times (clones so repeats don't clash). */
export function usePbr(id: PbrId, repeat: [number, number] = [1, 1]) {
  const [diffuse, normal] = useTexture([path(id, "diffuse"), path(id, "normal")]);
  return useMemo(() => {
    const prep = (t: THREE.Texture, srgb: boolean) => {
      const c = t.clone();
      c.wrapS = c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(repeat[0], repeat[1]);
      c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      c.anisotropy = 8;
      c.needsUpdate = true;
      return c;
    };
    return { map: prep(diffuse, true), normalMap: prep(normal, false) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diffuse, normal, repeat[0], repeat[1]]);
}

/** Daylight from a local CC0 pure-sky HDRI (also used as the visible sky). */
export function SkyLighting({ background = true, intensity = 1 }: { background?: boolean; intensity?: number }) {
  return <Environment files="/assets/hdri/hilly_terrain_01_puresky_1k.hdr" background={background} environmentIntensity={intensity} />;
}

/** In-canvas loading indicator for textures, HDRI and terrain. */
export function SceneLoader({ label = "Loading the scene" }: { label?: string }) {
  // Polled rather than subscribed: loaders report progress while other components are rendering.
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setProgress(useProgress.getState().progress), 120);
    return () => clearInterval(t);
  }, []);
  return (
    <Html center zIndexRange={[5, 0]}>
      <div className="mt-72 w-56 rounded-xl bg-ink-900/90 p-3 text-center text-xs text-warm shadow-xl" role="status">
        {label}... {Math.round(progress)}%
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-world2" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </Html>
  );
}

/** Box whose UVs are in metres / tile, so textures keep a real-world scale whatever the box size. */
const boxCache = new Map<string, THREE.BoxGeometry>();
export function worldBox(w: number, h: number, d: number, tile = 2) {
  const key = `${w.toFixed(3)}:${h.toFixed(3)}:${d.toFixed(3)}:${tile}`;
  const hit = boxCache.get(key);
  if (hit) return hit;
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // face order: +x, -x, +y, -y, +z, -z (4 vertices each)
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  boxCache.set(key, g);
  return g;
}
export function WorldBox({ args, tile = 2 }: { args: [number, number, number]; tile?: number }) {
  return <primitive object={worldBox(args[0], args[1], args[2], tile)} attach="geometry" />;
}
