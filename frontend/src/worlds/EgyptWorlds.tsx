/** Walkable Giza plateau (real elevation grid, published coordinates) and the walkable Great Pyramid interior. */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FollowSun, useCollision } from "../components/exploration/ExplorationCanvas";
import { localCollision, useRawModel, useWorldModel } from "../components/exploration/worldModel";
import { SceneLoader, SkyLighting, usePbr } from "../components/world/realism";
import { playerLive } from "../features/exploration/explorationStore";
import type { V3, WorldDef } from "../features/exploration/types";
import { loadTerrain, type Terrain } from "../features/geography/terrain";
import { AREAS, causewayLine, gizaGround, PYRAMIDS, SPHINX, toLocal, type GizaView } from "../features/history/egypt/giza";
import type { SpotDef } from "./MohenjoDaroWorld";

// ------------------------------------------------------------------------------------------- Giza layout
const at = (id: "great" | "khafre" | "menkaure") => toLocal(...PYRAMIDS.find((p) => p.id === id)!.lonlat);
const G = at("great");
const K = at("khafre");
const M = at("menkaure");
const S = toLocal(...SPHINX.lonlat);
const [CA, CB] = causewayLine();
const VALLEY: [number, number] = [CB[0] + 5, CB[1] + 22];
const MORTUARY: [number, number] = [CA[0] - 18, CA[1]];
const VILLAGE: [number, number] = [300, 910];
const CROW: [number, number] = [300, 800];

/** Levelled pads under monuments, blended into the real terrain (the 28 m grid cannot resolve them). */
export function gizaSurface(t: Terrain) {
  const g = gizaGround(t);
  const pad = (x: number, z: number, hw: number, hd: number, blend: number, dy = 0) => ({ x, z, hw, hd, blend, y: g.elevation(x, z) + dy });
  const pads = [pad(S[0] + 4, S[1], 52, 34, 26, -1.5), pad(VALLEY[0], VALLEY[1], 30, 30, 22), pad(MORTUARY[0], MORTUARY[1], 26, 36, 18), pad(VILLAGE[0], VILLAGE[1] - 10, 80, 80, 40), pad(CROW[0], CROW[1], 74, 10, 20)];
  const height = (x: number, z: number) => {
    let y = g.elevation(x, z);
    for (const p of pads) {
      const d = Math.max(Math.abs(x - p.x) - p.hw, Math.abs(z - p.z) - p.hd);
      if (d < p.blend) {
        const k = d <= 0 ? 1 : 1 - d / p.blend;
        y += (p.y - y) * k * k * (3 - 2 * k);
      }
    }
    return y;
  };
  return { ...g, height };
}
type Surface = ReturnType<typeof gizaSurface>;

const mastabas = (() => {
  const out: [number, number, number][] = [];
  for (const area of [AREAS.westField, AREAS.eastField]) {
    const [x0, z0, x1, z1] = area.rect;
    let i = 0;
    for (let x = x0 + 18; x < x1 - 10; x += 34) for (let z = z0 + 14; z < z1 - 10; z += 26) out.push([x, z, i++ % 3]);
  }
  return out;
})();

/** Spot heights are filled in from the surface at runtime (y here is metres above the ground). */
export const GIZA_SPOTS: (SpotDef & { lift: number })[] = [
  { id: "great", title: "Great Pyramid (Khufu)", prompt: "Inspect the masonry of the Great Pyramid", pos: [G[0] + 14, 0, G[1] - 116.6], lift: 1.5, range: 11, facts: ["khufu", "size", "casing", "capstone"], through: true },
  { id: "enter", title: "Into the Great Pyramid", prompt: "Enter the Great Pyramid", pos: [G[0] - 8.1, 0, G[1] - 109.4], lift: 8, range: 4.5, facts: ["entrance", "tunnel"], type: "enter", through: true },
  { id: "khafre", title: "Pyramid of Khafre", prompt: "Inspect Khafre's pyramid and its casing", pos: [K[0] + 40, 0, K[1] - 109], lift: 1.6, range: 18, facts: ["giza_group", "khafre_casing"], through: true },
  { id: "menkaure", title: "Pyramid of Menkaure", prompt: "Inspect the granite courses of Menkaure's pyramid", pos: [M[0] + 8, 0, M[1] - 53], lift: 1.6, range: 14, facts: ["giza_group", "menkaure_granite"], through: true },
  { id: "sphinx", title: "Great Sphinx", prompt: "Inspect the Great Sphinx", pos: [S[0] + 43, 0, S[1]], lift: 1.6, range: 14, facts: ["sphinx", "sphinx_facts"], through: true },
  { id: "causeway", title: "Khafre's causeway and Valley Temple", prompt: "Inspect the Valley Temple and causeway", pos: [VALLEY[0] + 26, 0, VALLEY[1]], lift: 1.6, range: 14, facts: ["causeway"], through: true },
  { id: "cemeteries", title: "Mastaba field", prompt: "Inspect the mastaba tombs", pos: [mastabas[4][0] + 17, 0, mastabas[4][1]], lift: 1.6, range: 14, facts: ["cemeteries"], through: true },
  { id: "workers", title: "Workers' town (Heit el-Ghurab)", prompt: "Inspect the workers' town", pos: [VILLAGE[0] - 50, 0, VILLAGE[1] - 66], lift: 1.4, range: 16, facts: ["lost_city", "workers", "merer"], through: true },
];

export const GIZA_BASE: WorldDef = {
  id: "giza",
  subject: "history",
  title: "The Giza Plateau",
  intro: "You are on the desert plateau at Giza, north of the Great Pyramid. Walk towards it and feel its size. Then compare the three pyramids, find the Sphinx, and climb the stair on the north face when you are ready to go inside.",
  spawn: { pos: [G[0] + 12, 0, G[1] - 215], yaw: 180 },
  player: { walkSpeed: 6, runSpeed: 20 },
  thirdPerson: true,
  scaleNote: "True scale on real elevation data (about 28 m grid, levelled under monuments). Walking speed is raised because the site is over a kilometre long. Temples, mastabas, causeway and workers' town are simplified; outlines are approximate.",
  waypoints: [
    { id: "start", label: "North of the Great Pyramid", pos: [G[0] + 12, 0, G[1] - 215], yaw: 180 },
    { id: "stair", label: "Stair to the pyramid entrance", pos: [G[0] - 8.1, 0, G[1] - 124], yaw: 180 },
    { id: "khafre", label: "Pyramid of Khafre", pos: [K[0] + 60, 0, K[1] - 150], yaw: 205 },
    { id: "menkaure", label: "Pyramid of Menkaure", pos: [M[0] + 25, 0, M[1] - 85], yaw: 205 },
    { id: "sphinx", label: "In front of the Sphinx", pos: [S[0] + 62, 0, S[1] + 10], yaw: 278 },
    { id: "causeway", label: "Valley Temple", pos: [VALLEY[0] + 44, 0, VALLEY[1]], yaw: 270 },
    { id: "cemeteries", label: "Western mastaba field", pos: [mastabas[4][0] + 24, 0, mastabas[4][1] - 4], yaw: 250 },
    { id: "workers", label: "Workers' town", pos: [VILLAGE[0] - 50, 0, VILLAGE[1] - 84], yaw: 180 },
    { id: "south", label: "South-west viewpoint (all three pyramids)", pos: [-900, 0, 900], yaw: 40 },
  ],
};

export function useGizaTerrain() {
  const [terrain, setTerrain] = useState<Terrain | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadTerrain("giza").then(setTerrain, () => setFailed(true));
  }, []);
  return { surface: useMemo(() => (terrain ? gizaSurface(terrain) : null), [terrain]), failed };
}

/** World definition and spots with real ground heights. */
export function gizaPlaced(s: Surface) {
  const y = (p: V3): V3 => [p[0], s.height(p[0], p[2]) + 0.4, p[2]];
  const base = s.baseOf("great");
  return {
    def: { ...GIZA_BASE, spawn: { ...GIZA_BASE.spawn, pos: y(GIZA_BASE.spawn.pos) }, waypoints: GIZA_BASE.waypoints.map((w) => ({ ...w, pos: y(w.pos) })) } as WorldDef,
    spots: GIZA_SPOTS.map((p) => ({ ...p, pos: [p.pos[0], (p.id === "enter" ? base : s.height(p.pos[0], p.pos[2])) + p.lift, p.pos[2]] as V3 })),
  };
}

function groundGeometry(s: Surface, nx: number, nz: number) {
  const { x0, x1, z0, z1 } = s.extent;
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, s.height(pos.getX(i), pos.getZ(i)));
  g.computeVertexNormals();
  return g;
}

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function Scatter({ node, places, castShadow = false }: { node: THREE.Object3D | undefined; places: THREE.Matrix4[]; castShadow?: boolean }) {
  const mesh = useMemo(() => {
    let found: THREE.Mesh | null = null;
    node?.traverse((o) => {
      if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
    });
    const src = found as THREE.Mesh | null;
    if (!src || !places.length) return null;
    const im = new THREE.InstancedMesh(src.geometry, src.material, places.length);
    places.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = castShadow;
    im.receiveShadow = true;
    im.computeBoundingSphere();
    return im;
  }, [node, places, castShadow]);
  useEffect(() => () => void mesh?.dispose(), [mesh]);
  return mesh ? <primitive object={mesh} /> : null;
}

export function GizaWalkScene({ surface, view }: { surface: Surface; view: GizaView }) {
  const raw = useRawModel("giza");
  const model = useWorldModel("giza");
  const sand = usePbr("aerial_sand", [260, 230]);
  const ground = useMemo(() => groundGeometry(surface, 250, 220), [surface]);
  const causeway = useMemo(() => {
    const n = 40;
    const geo = new THREE.PlaneGeometry(1, 1, n, 2);
    const p = geo.attributes.position as THREE.BufferAttribute;
    const dir = new THREE.Vector2(CB[0] - CA[0], CB[1] - CA[1]);
    const len = dir.length();
    dir.normalize();
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5;
      const v = p.getY(i);
      const x = CA[0] + (CB[0] - CA[0]) * u - dir.y * v * 5.5;
      const z = CA[1] + (CB[1] - CA[1]) * u + dir.x * v * 5.5;
      p.setXYZ(i, x, surface.height(x, z) + 0.55 - Math.abs(v) * 0.5, z);
      uv.setXY(i, (u * len) / 3, v * 2);
    }
    geo.computeVertexNormals();
    return geo;
  }, [surface]);
  const paving = usePbr("sandstone_blocks_08", [1, 1]);

  const pieces = useMemo(() => {
    const y = (x: number, z: number) => surface.height(x, z);
    const list: { node: string; col: string; pos: V3 }[] = [
      ...(["great", "khafre", "menkaure"] as const).map((id) => {
        const [x, z] = at(id);
        return { node: `Pyramid_${id}_${view === "today" ? "today" : "ok"}`, col: `Collision_${id}`, pos: [x, surface.baseOf(id), z] as V3 };
      }),
      { node: "Sphinx", col: "Collision_sphinx", pos: [S[0], y(S[0], S[1]), S[1]] },
      { node: "SphinxEnclosure", col: "Collision_enclosure", pos: [S[0], y(S[0], S[1]), S[1]] },
      { node: "ValleyTemple", col: "Collision_ValleyTemple", pos: [VALLEY[0], y(...VALLEY), VALLEY[1]] },
      { node: "MortuaryTemple", col: "Collision_MortuaryTemple", pos: [MORTUARY[0], y(...MORTUARY), MORTUARY[1]] },
      { node: "Village", col: "Collision_Village", pos: [VILLAGE[0], y(...VILLAGE), VILLAGE[1]] },
      { node: "WallOfTheCrow", col: "Collision_WallOfTheCrow", pos: [CROW[0], y(...CROW), CROW[1]] },
    ];
    return list;
  }, [surface, view]);

  const nodes = useMemo(
    () =>
      pieces.map((p) => {
        const src = model.node(p.node);
        const o = src ? src.clone(true) : new THREE.Group();
        o.position.set(...p.pos);
        return o;
      }),
    [pieces, model],
  );
  const mast = useMemo(() => {
    const make = (k: number[]) => mastabas.filter((m) => k.includes(m[2])).map(([x, z]) => new THREE.Matrix4().makeTranslation(x, surface.height(x, z) - 0.1, z));
    return { A: make([0, 1]), B: make([2]) };
  }, [surface]);

  const collision = useMemo(() => {
    const out: THREE.BufferGeometry[] = [ground];
    const seen = new Set<string>();
    for (const p of pieces) {
      if (seen.has(p.col)) continue;
      seen.add(p.col);
      for (const g of localCollision(raw, p.col)) out.push(g.translate(...p.pos));
    }
    for (const [ms, n] of [[mast.A, "Collision_MastabaA"], [mast.B, "Collision_MastabaB"]] as const) for (const m of ms) for (const g of localCollision(raw, n)) out.push(g.applyMatrix4(m));
    // edges of the mapped area
    const { x0, x1, z0, z1 } = surface.extent;
    for (const [w, d, x, z] of [[4, z1 - z0, x0 + 12, (z0 + z1) / 2], [4, z1 - z0, x1 - 12, (z0 + z1) / 2], [x1 - x0, 4, (x0 + x1) / 2, z0 + 12], [x1 - x0, 4, (x0 + x1) / 2, z1 - 12]]) out.push(new THREE.BoxGeometry(w, 400, d).translate(x, 100, z));
    return out;
    // the collision set does not depend on the view
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ground, raw, mast, surface]);
  useCollision(collision);

  const { blocks, rocks } = useMemo(() => {
    const r = rng(77);
    const blocks: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const put = (arr: THREE.Matrix4[], x: number, z: number, s: number, sink: number) => {
      q.setFromEuler(e.set((r() - 0.5) * 0.4, r() * 6.28, (r() - 0.5) * 0.4));
      arr.push(new THREE.Matrix4().compose(new THREE.Vector3(x, surface.height(x, z) - sink * s, z), q, new THREE.Vector3(s, s * (0.7 + r() * 0.5), s)));
    };
    for (const p of PYRAMIDS) {
      const [cx, cz] = toLocal(...p.lonlat);
      const n = Math.round(p.base * 1.4);
      for (let i = 0; i < n; i++) {
        const side = Math.floor(r() * 4);
        const u = (r() - 0.5) * p.base * 1.05;
        const d = p.base / 2 + 1 + r() * r() * 13;
        const [x, z] = [[u, -d], [d, u], [u, d], [-d, u]][side];
        if (p.id === "great" && side === 0 && u > -16 && u < 22) continue; // keep the approach to the stair clear
        put(blocks, cx + x, cz + z, 0.5 + r() * 0.9, 0.1);
      }
    }
    const rocks: THREE.Matrix4[] = [];
    for (let i = 0; i < 1500; i++) {
      const x = -900 + r() * 1500;
      const z = -420 + r() * 1500;
      if (PYRAMIDS.some((p) => Math.max(Math.abs(x - toLocal(...p.lonlat)[0]), Math.abs(z - toLocal(...p.lonlat)[1])) < p.base / 2 + 3)) continue;
      put(rocks, x, z, 0.12 + r() * r() * 1.3, 0.12);
    }
    return { blocks, rocks };
  }, [surface]);

  return (
    <>
      <SkyLighting intensity={0.75} />
      <hemisphereLight args={["#fff4dd", "#b08c5c", 0.4]} />
      <FollowSun dir={[0.62, 0.55, -0.5]} intensity={3.4} color="#ffe8c2" range={110} />
      <mesh geometry={ground} receiveShadow>
        <meshStandardMaterial {...sand} color={new THREE.Color("#ffe3b4").multiplyScalar(1.25)} roughness={1} />
      </mesh>
      <mesh geometry={causeway} receiveShadow>
        <meshStandardMaterial {...paving} color="#d9c49a" roughness={1} side={THREE.DoubleSide} />
      </mesh>
      {nodes.map((o, i) => (
        <primitive key={pieces[i].node} object={o} />
      ))}
      <Scatter node={model.node("MastabaA")} places={mast.A} castShadow />
      <Scatter node={model.node("MastabaB")} places={mast.B} castShadow />
      <Scatter node={model.node("Block_1")} places={blocks} castShadow />
      <Scatter node={model.node("Rock_1")} places={rocks} />
    </>
  );
}

export const GizaLoading = () => <SceneLoader label="Loading Giza's elevation data" />;

// ------------------------------------------------------------------------------------------- interior
export const PYRAMID_WORLD: WorldDef = {
  id: "pyramid-interior",
  subject: "history",
  title: "Inside the Great Pyramid",
  intro: "You are inside the original entrance on the north face, seventeen metres up. The Descending Passage goes down in front of you. It is low, so you will crouch. Part way down, an opening on the right leads round the granite plugs to the Ascending Passage, the Grand Gallery and the King's Chamber.",
  spawn: { pos: [0, 17.1, -104.2], yaw: 180 },
  player: { radius: 0.2, height: 1.68, crouchHeight: 1.0, stepHeight: 0.42, walkSpeed: 2.2, runSpeed: 4.2 },
  scaleNote: "Published sizes in metres; the layout is an educational schematic, not a survey. Wooden boards, handrails, bars and lamps are modern fittings. The route round the plugs is simplified, and visitors today cannot enter every space shown. Detected voids are not walkable.",
  waypoints: [
    { id: "entrance", label: "Original entrance", pos: [0, 17.1, -104.2], yaw: 180 },
    { id: "descending", label: "Descending Passage", pos: [0, 12.4, -92], yaw: 180 },
    { id: "link", label: "Opening to the visitors' route", pos: [-2.6, 7.3, -81.8], yaw: 180 },
    { id: "plugs", label: "Below the granite plugs", pos: [0, 5.3, -77.8], yaw: 180 },
    { id: "subterranean", label: "Subterranean Chamber", pos: [-1.4, -28, -2], yaw: 270 },
    { id: "ascending", label: "Ascending Passage", pos: [0, 10, -65.5], yaw: 180 },
    { id: "gallery", label: "Foot of the Grand Gallery", pos: [0.15, 21.8, -42.2], yaw: 180 },
    { id: "queens", label: "'Queen's Chamber'", pos: [0, 21.8, -0.4], yaw: 270 },
    { id: "gallery-top", label: "Top of the Grand Gallery", pos: [0, 43.1, 0.5], yaw: 0 },
    { id: "kings", label: "King's Chamber", pos: [0, 43.1, 8], yaw: 270 },
  ],
};

export const PYRAMID_SPOTS: SpotDef[] = [
  { id: "entrance", title: "Original entrance (north face)", prompt: "Inspect the original entrance", pos: [0, 18.3, -102.2], range: 2.6, facts: ["entrance", "tunnel", "nfcorridor"], through: true },
  { id: "exit", title: "Way out", prompt: "Leave the pyramid", pos: [0, 18, -106.6], range: 2.4, facts: ["entrance"], type: "enter", through: true },
  { id: "descending", title: "Descending Passage", prompt: "Inspect the Descending Passage", pos: [0.45, 13, -92.4], range: 3, facts: ["descending"], through: true },
  { id: "plugs", title: "Granite plugs", prompt: "Inspect the granite plugs", pos: [0, 5.8, -74.9], range: 3, facts: ["ascending"], through: true },
  { id: "tunnel", title: "Visitors' tunnel (traditionally al-Ma'mun's)", prompt: "Inspect the later tunnel", pos: [-3, 8.4, -84.5], range: 3, facts: ["tunnel"], through: true },
  { id: "tunnel-exit", title: "Way out by the visitors' tunnel", prompt: "Leave by the visitors' tunnel", pos: [-3, 8.2, -108.6], range: 2.6, facts: ["tunnel"], type: "enter", through: true },
  { id: "subterranean", title: "Subterranean Chamber (unfinished)", prompt: "Inspect the unfinished chamber", pos: [-4.5, -26.9, -2], range: 3.6, facts: ["subterranean"], through: true },
  { id: "ascending", title: "Ascending Passage", prompt: "Inspect the Ascending Passage", pos: [0.45, 12.5, -61.5], range: 3, facts: ["ascending"], through: true },
  { id: "queens", title: "'Queen's Chamber' (conventional name)", prompt: "Inspect the corbelled niche", pos: [1.2, 23, 0.3], range: 4, facts: ["queens_room", "queens_name", "shafts"], through: true },
  { id: "gallery", title: "Grand Gallery", prompt: "Look up at the corbelled walls", pos: [0, 28.4, -30], range: 4.2, facts: ["gallery", "well", "bigvoid"], through: true },
  { id: "ante", title: "Antechamber", prompt: "Inspect the portcullis grooves", pos: [0.5, 44.2, 3.6], range: 2.4, facts: ["antechamber"], through: true },
  { id: "kings", title: "King's Chamber", prompt: "Inspect the granite chamber and coffer", pos: [-6.6, 43.9, 7.9], range: 4, facts: ["kings", "relieving"], through: true },
];

const LAMPS: V3[] = [
  [0, 19.2, -104.6], [0, 22.9, -40.4], [0, 31.2, -24], [0, 39.4, -8], [-1.6, 25.6, 0], [-4.6, 47.4, 8], [-2, -25.4, -2], [-3, 8.8, -92], [-3, 8.8, -76],
];

export function PyramidWalkScene() {
  const model = useWorldModel("pyramid_interior");
  useCollision(model.collision);
  const lamp = useRef<THREE.PointLight>(null);
  const spots = useRef<(THREE.PointLight | null)[]>([]);
  useFrame(({ camera }) => {
    lamp.current?.position.set(camera.position.x, camera.position.y + 0.12, camera.position.z);
    // only the nearest three room lamps are lit: cheap, and other rooms are out of sight anyway
    const near = LAMPS.map((l, i) => ({ i, d: (l[0] - playerLive.x) ** 2 + (l[1] - playerLive.y) ** 2 + (l[2] - playerLive.z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, 3);
    spots.current.forEach((s, k) => {
      const n = near[k];
      if (s && n) s.position.set(...LAMPS[n.i]);
    });
  });
  return (
    <>
      <hemisphereLight args={["#ffe6c0", "#7a5f40", 0.5]} />
      <ambientLight intensity={0.12} color="#ffdcae" />
      <pointLight ref={lamp} intensity={5} distance={13} decay={1.7} color="#ffd9a0" />
      {[0, 1, 2].map((k) => (
        <pointLight key={k} ref={(l) => (spots.current[k] = l)} intensity={18} distance={16} decay={1.6} color="#ffc987" />
      ))}
      {LAMPS.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.06, 10, 8]} />
          <meshBasicMaterial color="#fff0cf" toneMapped={false} />
        </mesh>
      ))}
      <primitive object={model.scene} />
    </>
  );
}
