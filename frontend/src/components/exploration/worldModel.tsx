/**
 * Loads the Blender-made GLBs (Draco, local decoder) and gives their named materials the shared CC0 PBR textures.
 * GLB conventions (see docs/ARCHITECTURE.md, "Walkable worlds"): UVs in metres, baked AO and tint in COLOR_0,
 * nodes named "Collision..." are invisible proxies for the player controller.
 */
import { useGLTF, useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { PbrId } from "../world/realism";

const DRACO = "/assets/draco/";
/** /assets is cached as immutable, so a model that changes after release needs a new URL: raise its number here. */
const MODEL_VERSION: Record<string, number> = { mohenjo_daro: 2 };
export const modelUrl = (id: string) => `/assets/models/${id}.glb${MODEL_VERSION[id] ? `?v=${MODEL_VERSION[id]}` : ""}`;

interface MatSpec {
  tex?: PbrId;
  /** Metres covered by one texture tile. */
  tile?: number;
  color: string;
  rough?: number;
  metal?: number;
  normal?: number;
  opacity?: number;
  emissive?: string;
  glow?: number;
  /** Brightness multiplier and colour desaturation of the texture (0..1). */
  boost?: number;
  desat?: number;
}

/** Every material name used in tools/blender. */
export const MATERIALS: Record<string, MatSpec> = {
  // Mohenjo-daro
  brick: { tex: "red_bricks_04", tile: 1.6, color: "#ffd9b0", normal: 1.2, boost: 1.75, desat: 0.5 },
  brick_dark: { tex: "red_bricks_04", tile: 1.6, color: "#c9a27c", normal: 1, boost: 1.2, desat: 0.5 },
  mudbrick: { tex: "dry_ground_01", tile: 2.5, color: "#d8b48a", normal: 1.3 },
  earth: { tex: "dry_ground_01", tile: 4, color: "#e6cfa8" },
  earth_street: { tex: "dry_ground_01", tile: 2.6, color: "#f0dab4" },
  earth_dark: { tex: "dry_ground_01", tile: 3, color: "#a98f6d" },
  pave: { tex: "dry_ground_01", tile: 2.2, color: "#e3c4a0" },
  stone_slab: { tex: "sandstone_cracks", tile: 3, color: "#cfc4b2", desat: 0.5 },
  bitumen: { color: "#1d1a17", rough: 0.75 },
  water_dark: { color: "#12202a", rough: 0.08, metal: 0.1 },
  terracotta: { tex: "dry_ground_01", tile: 0.8, color: "#c4714a", rough: 0.85 },
  shrub: { color: "#7d7a4c", rough: 1 },
  // Giza
  core: { tex: "sandstone_cracks", tile: 5, color: "#f5e6c8", normal: 1.4, boost: 1.3, desat: 0.5 },
  casing_old: { tex: "sandstone_cracks", tile: 9, color: "#fbf1da", normal: 0.9, boost: 1.4, desat: 0.5 },
  casing_new: { tex: "sandstone_cracks", tile: 12, color: "#fff8ea", normal: 0.5, rough: 0.6, boost: 1.7, desat: 0.75 },
  granite_red: { tex: "sandstone_cracks", tile: 3, color: "#d29a86", normal: 0.8, boost: 1.1, desat: 0.85 },
  sphinx: { tex: "sandstone_cracks", tile: 6, color: "#f6dfb4", normal: 1.3, boost: 1.35, desat: 0.45 },
  alabaster: { tex: "old_sandstone_02", tile: 4, color: "#efe4cf", rough: 0.6 },
  dark: { color: "#0d0b09", rough: 1 },
  // Pyramid interior
  limestone: { tex: "sandstone_blocks_08", tile: 2.6, color: "#e8dcc4", normal: 1.1, desat: 0.45 },
  granite: { tex: "sandstone_cracks", tile: 3.4, color: "#c08f80", normal: 0.6, boost: 1.1, desat: 0.85, rough: 0.6 },
  bedrock: { tex: "rock_face", tile: 3.2, color: "#f2dcb6", normal: 1.3, boost: 1.5, desat: 0.7 },
  rough: { tex: "rock_face", tile: 2.4, color: "#f2dcb6", normal: 1.3, boost: 1.4, desat: 0.7 },
  coffer: { tex: "sandstone_cracks", tile: 1.6, color: "#8a6f66", normal: 0.4, desat: 0.9, rough: 0.45 },
  // Dholavira and Sanchi
  stone: { tex: "rustic_stone_wall", tile: 2.6, color: "#d9ccb4", normal: 1.3 },
  polished_stone: { tex: "old_sandstone_02", tile: 2.4, color: "#e4c8a4", rough: 0.45, normal: 0.4, desat: 0.4, boost: 1.2 },
  gravel: { tex: "rock_face", tile: 2.5, color: "#d2cabc", desat: 0.85, boost: 1.4 },
  sandstone: { tex: "old_sandstone_02", tile: 2.2, color: "#f4e2c4", normal: 0.9, desat: 0.4, boost: 1.25 },
  paving: { tex: "old_sandstone_02", tile: 3, color: "#e0cfb4", normal: 0.8, desat: 0.5, boost: 1.2 },
  grass: { tex: "aerial_grass_rock", tile: 8, color: "#d9d6a0" },
  leaf: { color: "#6f8f42", rough: 0.9 },
  leaf_dark: { color: "#3f5a36", rough: 0.95 },
  bark: { color: "#5b4630", rough: 1 },
  // Laboratory
  floor: { tex: "floor_tiles_06", tile: 2.2, color: "#ffffff", rough: 0.4, normal: 0.4, boost: 1.5, desat: 0.4 },
  plaster: { color: "#eef0ec", rough: 0.95 },
  ceiling: { color: "#fafafa", rough: 0.95 },
  worktop: { tex: "wood_table_001", tile: 1.8, color: "#ffe6c4", rough: 0.4, normal: 0.4, boost: 1.9, desat: 0.35 },
  worktop_dark: { color: "#2b2f36", rough: 0.35 },
  wood: { tex: "wood_table_001", tile: 1.2, color: "#c9a27a", rough: 0.7, boost: 1.4, desat: 0.4 },
  wood_dark: { tex: "wood_table_001", tile: 0.6, color: "#c08a5c", rough: 0.45, boost: 1.4 },
  wood_shelf: { tex: "wood_table_001", tile: 1.1, color: "#ffe0b8", rough: 0.55, boost: 1.8, desat: 0.35 },
  door: { tex: "wood_table_001", tile: 1.8, color: "#a7c0cf", rough: 0.5 },
  cabinet: { color: "#dfe5ea", rough: 0.45 },
  cabinet_door: { color: "#7f9db3", rough: 0.4 },
  skirting: { color: "#4b5663", rough: 0.6 },
  white: { color: "#f5f6f7", rough: 0.5 },
  alu: { color: "#c3cad1", rough: 0.35, metal: 0.8 },
  metal: { color: "#c9ced4", rough: 0.28, metal: 0.95 },
  metal_dark: { color: "#3f4750", rough: 0.4, metal: 0.7 },
  pipe: { color: "#aab3bb", rough: 0.4, metal: 0.6 },
  brass: { color: "#d2a24a", rough: 0.25, metal: 0.95 },
  black: { color: "#16181b", rough: 0.5 },
  bakelite: { color: "#e9e4d8", rough: 0.35 },
  bakelite_dark: { color: "#33261c", rough: 0.35 },
  sky_glass: { color: "#dcecf8", emissive: "#cfe6fa", glow: 0.9 },
  light_panel: { color: "#ffffff", emissive: "#fffdf6", glow: 1.1 },
  glass: { color: "#eaf6fb", rough: 0.05, opacity: 0.28 },
  cab_glass: { color: "#dbe9f1", rough: 0.05, opacity: 0.16 },
  bulb_glass: { color: "#fffbeb", rough: 0.04, opacity: 0.26 },
  liquid_blue: { color: "#2f7fd1", rough: 0.1, opacity: 0.85 },
  liquid_amber: { color: "#d08a2e", rough: 0.1, opacity: 0.85 },
  bottle_amber: { color: "#5f3413", rough: 0.15 },
  bottle_white: { color: "#eceff1", rough: 0.4 },
  label: { color: "#f6f2e6", rough: 0.7 },
  mat: { color: "#2c5a4c", rough: 0.85 },
  meter_body: { color: "#d9a520", rough: 0.45 },
  ruler: { color: "#e4c27a", rough: 0.6 },
  crate_blue: { color: "#2563a8", rough: 0.5 },
  crate_red: { color: "#b03a2e", rough: 0.5 },
  crate_yellow: { color: "#d9a51f", rough: 0.5 },
  cardboard: { color: "#b58c5c", rough: 0.95 },
  wire_red: { color: "#c8312b", rough: 0.4 },
  wire_black: { color: "#1c1e21", rough: 0.4 },
  wire_yellow: { color: "#e2b21e", rough: 0.4 },
  signal_red: { color: "#c5221f", rough: 0.35 },
  signal_green: { color: "#1e8e4e", rough: 0.5 },
  coat: { color: "#f3f5f6", rough: 0.95 },
  cell_body: { color: "#1e3a8a", rough: 0.35 },
  cell_top: { color: "#16181b", rough: 0.4 },
  cell_label: { color: "#f3c623", rough: 0.4 },
  // Plant cell (conventional colours)
  cell_wall: { color: "#8fb96a", rough: 0.6 },
  cell_membrane: { color: "#d8c46a", rough: 0.4 },
  vacuole: { color: "#8fd0e8", rough: 0.1, opacity: 0.55 },
  nucleus: { color: "#8a63b8", rough: 0.4 },
  nucleolus: { color: "#55348a", rough: 0.4 },
  chloroplast: { color: "#3f8f3a", rough: 0.4 },
  mitochondrion: { color: "#c9682f", rough: 0.4 },
  whiteboard: { color: "#ffffff", rough: 0.3 },
  poster_1: { color: "#ffffff", rough: 0.8 },
  poster_2: { color: "#ffffff", rough: 0.8 },
  poster_3: { color: "#ffffff", rough: 0.8 },
};

const texUrl = (id: PbrId, m: "diffuse" | "normal") => `/assets/textures/${id}/${m}.jpg`;

export interface WorldModel {
  scene: THREE.Group;
  /** Geometry of nodes whose name starts with "Collision", in world space. */
  collision: THREE.BufferGeometry[];
  node: (name: string) => THREE.Object3D | undefined;
}

type Overrides = Record<string, THREE.Material>;
const NONE: Overrides = {};

/** Load a GLB, bind materials, split collision proxies from render meshes. `materials` overrides specs by name. */
export function useWorldModel(id: string, materials: Overrides = NONE): WorldModel {
  const gltf = useGLTF(modelUrl(id), DRACO);
  const used = useMemo(() => {
    const names = new Set<string>();
    gltf.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && !Array.isArray(m)) names.add(m.name);
    });
    return [...names];
  }, [gltf]);
  const texIds = useMemo(() => [...new Set(used.map((n) => MATERIALS[n]?.tex).filter(Boolean))] as PbrId[], [used]);
  const textures = useTexture(texIds.flatMap((t) => [texUrl(t, "diffuse"), texUrl(t, "normal")]));

  const world = useMemo(() => {
    const scene = gltf.scene.clone(true);
    scene.updateMatrixWorld(true);
    const bound = new Map<string, THREE.Material>();
    const make = (name: string): THREE.Material => {
      if (materials[name]) return materials[name];
      const hit = bound.get(name);
      if (hit) return hit;
      const s = MATERIALS[name] ?? { color: "#b9b2a6" };
      const m = new THREE.MeshStandardMaterial({
        name,
        color: s.color,
        roughness: s.rough ?? 0.92,
        metalness: s.metal ?? 0,
        vertexColors: !s.opacity && !s.emissive,
        side: THREE.DoubleSide,
        transparent: Boolean(s.opacity),
        opacity: s.opacity ?? 1,
        depthWrite: !s.opacity,
        emissive: new THREE.Color(s.emissive ?? "#000000"),
        emissiveIntensity: s.glow ?? 0,
      });
      if (s.tex) {
        const k = texIds.indexOf(s.tex);
        const prep = (t: THREE.Texture, srgb: boolean) => {
          const c = t.clone();
          c.wrapS = c.wrapT = THREE.RepeatWrapping;
          c.repeat.set(1 / (s.tile ?? 2), 1 / (s.tile ?? 2));
          c.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          c.anisotropy = 8;
          c.needsUpdate = true;
          return c;
        };
        m.map = prep(textures[k * 2], true);
        m.normalMap = prep(textures[k * 2 + 1], false);
        m.normalScale.set(s.normal ?? 1, s.normal ?? 1);
      }
      if (s.boost) m.color.multiplyScalar(s.boost);
      if (s.desat) {
        m.onBeforeCompile = (sh) => {
          sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15))), ${s.desat!.toFixed(2)}) * mix(vec3(1.0), diffuse, ${s.desat!.toFixed(2)} * 0.35);`);
        };
        m.customProgramCacheKey = () => `desat${s.desat}`;
      }
      bound.set(name, m);
      return m;
    };
    const collision: THREE.BufferGeometry[] = [];
    const drop: THREE.Object3D[] = [];
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      // multi-material Blender meshes arrive as a named group of primitives, so check the ancestors too
      let collider = false;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name.startsWith("Collision")) collider = true;
      if (collider) {
        collision.push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
        drop.push(mesh);
        return;
      }
      mesh.material = make((mesh.material as THREE.Material).name);
      const see = (mesh.material as THREE.Material).transparent;
      mesh.castShadow = !see;
      mesh.receiveShadow = !see;
    });
    for (const o of drop) o.removeFromParent();
    return { scene, collision, node: (name: string) => scene.getObjectByName(name), own: [...bound.values()] as THREE.MeshStandardMaterial[] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf, textures, texIds]);
  // Materials and tiled texture copies belong to this visit (the GLB and its geometry stay cached for the next one).
  useEffect(
    () => () => {
      for (const m of world.own) {
        m.map?.dispose();
        m.normalMap?.dispose();
        m.dispose();
      }
      for (const g of world.collision) g.dispose();
    },
    [world],
  );
  return world;
}

/** Collision geometry of one named group, kept in its own local frame (for pieces the app places itself). */
export function localCollision(gltf: { scene: THREE.Object3D }, name: string): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const root = gltf.scene.getObjectByName(name);
  root?.updateMatrixWorld(true);
  root?.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) out.push(m.geometry.clone().applyMatrix4(m.matrixWorld));
  });
  return out;
}

export const useRawModel = (id: string) => useGLTF(modelUrl(id), DRACO);
