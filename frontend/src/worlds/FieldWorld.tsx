/** Walkable geography field trips on real elevation patches (1 scene metre = 10 real metres). */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FollowSun, useCollision } from "../components/exploration/ExplorationCanvas";
import { useWorldModel } from "../components/exploration/worldModel";
import { SkyLighting, usePbr, type PbrId } from "../components/world/realism";
import { playerLive, QUALITY, reducedMotion, useExploration } from "../features/exploration/explorationStore";
import type { V3, WorldDef } from "../features/exploration/types";
import { FIELD_SCALE, fieldFrame, monsoonTransect, riverPaths, type FieldStop, type RiverPath } from "../features/geography/field";
import { loadTerrain, sampleElevation, type Terrain, type TerrainRegionId } from "../features/geography/terrain";

export interface FieldSite {
  stop: FieldStop;
  terrain: Terrain;
  rivers: RiverPath[];
  half: [number, number];
  /** Scene height of the ground. */
  height: (x: number, z: number) => number;
  /** Real elevation in metres at a scene point. */
  metres: (x: number, z: number) => number;
  waterY: number | null;
  def: WorldDef;
  /** Measuring line across the landscape: end points and the three posts. */
  line: { a: [number, number]; b: [number, number]; posts: V3[] };
  view: V3;
  sign: V3;
  gauges: Record<"coast" | "crest" | "lee", { pos: V3; index: number }> | null;
}

export function useFieldSite(stop: FieldStop): FieldSite | "error" | null {
  const [terrain, setTerrain] = useState<Terrain | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    setTerrain(null);
    setFailed(false);
    loadTerrain(stop.terrain as TerrainRegionId).then((t) => live && setTerrain(t), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [stop]);
  return useMemo(() => (failed ? "error" : terrain && terrain.meta.id === stop.terrain ? buildSite(stop, terrain) : null), [terrain, failed, stop]);
}

export function buildSite(stop: FieldStop, t: Terrain): FieldSite {
  const f = fieldFrame(t);
  const rivers = riverPaths(t, stop);
  const base = t.meta.min_m < 0 ? 0 : t.meta.min_m;
  const k = stop.exaggeration / FIELD_SCALE;
  const sy = (m: number) => (m - base) * k;
  const delta = stop.biome === "delta";
  const metres = (x: number, z: number) => sampleElevation(t, ...f.toLonLat(x, z)) ?? base;
  // spatial hash of river points, so carving the valley floor is cheap
  const cell = 24;
  const hash = new Map<string, { x: number; z: number; y: number; w: number }[]>();
  for (const r of rivers)
    for (const p of r.pts) {
      const key = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
      if (!hash.has(key)) hash.set(key, []);
      hash.get(key)!.push({ x: p.x, z: p.z, y: delta ? 0.2 : sy(p.m), w: r.width });
    }
  const height = (x: number, z: number) => {
    let y = sy(metres(x, z));
    if (delta) y = Math.max(0.5, Math.min(y, 2.2)); // the radar surface shows tree tops: use low, nearly flat mud islands
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    let best = Infinity;
    let hit: { y: number; w: number } | null = null;
    for (let i = cx - 2; i <= cx + 2; i++)
      for (let j = cz - 2; j <= cz + 2; j++)
        for (const p of hash.get(`${i},${j}`) ?? []) {
          const d = Math.hypot(p.x - x, p.z - z) - p.w;
          if (d < best) {
            best = d;
            hit = p;
          }
        }
    if (hit && best < hit.w * 1.4 + 6) {
      const u = Math.max(0, Math.min(1, (best + hit.w * 0.3) / (hit.w * 1.7 + 6)));
      const s = u * u * (3 - 2 * u);
      const bed = hit.y - 1.1;
      y = bed + (Math.max(y, bed + 0.2) - bed) * s;
    }
    return y;
  };
  const P = (x: number, z: number, lift = 0): V3 => [x, height(x, z) + lift, z];
  // Stand beside the main river (or on chosen high ground) facing downstream.
  let view: [number, number] = [0, 0];
  let yaw = 270;
  let across: [number, number] = [0, 1];
  const main = rivers.find((r) => r.name === "Ganga") ?? rivers[0];
  if (main) {
    const u = stop.id === "field:gaumukh" ? 0.12 : stop.id === "field:devprayag" ? 0.06 : 0.4;
    const i = Math.max(3, Math.floor(main.pts.length * u));
    const p = main.pts[i];
    const q = main.pts[Math.min(main.pts.length - 1, i + 6)];
    const L = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const dir = [(q.x - p.x) / L, (q.z - p.z) / L];
    across = [-dir[1], dir[0]];
    const side = height(p.x + across[0] * (main.width + 16), p.z + across[1] * (main.width + 16)) < height(p.x - across[0] * (main.width + 16), p.z - across[1] * (main.width + 16)) ? 1 : -1;
    const off = main.width * 1.7 + 11;
    view = [p.x + across[0] * side * off, p.z + across[1] * side * off];
    yaw = (Math.atan2(dir[0] - across[0] * side * 0.3, -(dir[1] - across[1] * side * 0.3)) * 180) / Math.PI;
  } else if (stop.biome === "ghats") {
    const m = monsoonTransect(t);
    view = [(m.crest / 79 - 0.5) * 2 * f.half[0] + 6, 0];
    across = [1, 0];
  } else across = [1, 0];
  const reach = Math.min(f.half[0], f.half[1]) * 0.55;
  const clampX = (v: number) => Math.max(-f.half[0] + 30, Math.min(f.half[0] - 30, v));
  const clampZ = (v: number) => Math.max(-f.half[1] + 30, Math.min(f.half[1] - 30, v));
  const a: [number, number] = [clampX(view[0] - across[0] * reach), clampZ(view[1] - across[1] * reach)];
  const b: [number, number] = [clampX(view[0] + across[0] * reach), clampZ(view[1] + across[1] * reach)];
  const step = [0.12, 0.62, 0.9].map((u) => {
    // three posts near the viewpoint, along the measuring line
    const x = view[0] + (b[0] - a[0]) * (u - 0.5) * 0.16;
    const z = view[1] + (b[1] - a[1]) * (u - 0.5) * 0.16 + 3.5;
    return P(x, z, 1.5);
  });
  const rad = (yaw * Math.PI) / 180;
  const ahead: [number, number] = [view[0] + Math.sin(rad) * 7, view[1] - Math.cos(rad) * 7];
  const back: [number, number] = [view[0] - Math.sin(rad) * 6 + Math.cos(rad) * 4, view[1] + Math.cos(rad) * 6 + Math.sin(rad) * 4];
  let gauges: FieldSite["gauges"] = null;
  if (stop.biome === "ghats") {
    const m = monsoonTransect(t);
    const g = (i: number, z: number, index: number) => ({ pos: P((i / 79 - 0.5) * 2 * f.half[0], z, 1.4), index });
    gauges = { coast: g(m.gauges.coast.i, 4, m.gauges.coast.index), crest: g(m.gauges.crest.i, -5, m.gauges.crest.index), lee: g(m.gauges.lee.i, 4, m.gauges.lee.index) };
  }
  const spawn = P(view[0], view[1], 0.2);
  const def: WorldDef = {
    id: stop.id,
    subject: "geography",
    title: stop.title,
    intro: stop.intro,
    spawn: { pos: spawn, yaw },
    player: { walkSpeed: 5.5, runSpeed: 16, maxSlopeDeg: 58, stepHeight: 0.7 },
    thirdPerson: true,
    scaleNote: `Real elevation data, shown at 1:${FIELD_SCALE}: each step covers about ten times the ground. Heights are stretched ${stop.exaggeration}x. River lines are traced along the lowest ground and are approximate; plants, rocks and water are illustrative. Not for navigation.`,
    waypoints: [
      { id: "view", label: "Viewpoint", pos: spawn, yaw },
      ...(gauges ? (Object.entries(gauges) as [string, { pos: V3 }][]).map(([k, g]) => ({ id: k, label: `Rain gauge: ${k === "lee" ? "behind the crest" : k}`, pos: P(g.pos[0] - 4, g.pos[2], 0.3), yaw: 90 })) : []),
      ...[["High ground", 0.42, 0.25], ["Far viewpoint", -0.42, -0.3]].map(([label, u, v]) => ({ id: String(label), label: String(label), pos: P((u as number) * f.half[0] * 2 * 0.8, (v as number) * f.half[1] * 2 * 0.8, 0.4), yaw: 180 })),
    ],
  };
  return { stop, terrain: t, rivers, half: f.half, height, metres, waterY: delta ? 0.2 : null, def, line: { a, b, posts: step }, view: P(ahead[0], ahead[1], 1.4), sign: P(back[0], back[1], 2), gauges };
}

const LOOK: Record<FieldStop["biome"], { low: PbrId; high: PbrId; lowC: string; highC: string; fog: string; sun: V3; slope: number }> = {
  alpine: { low: "rock_face", high: "rock_face", lowC: "#b3aca2", highC: "#f4f7fb", fog: "#cfdbe6", sun: [0.6, 0.6, 0.4], slope: 0.6 },
  hills: { low: "aerial_grass_rock", high: "rocky_terrain_02", lowC: "#c2cc8f", highC: "#b9ad98", fog: "#d3dde0", sun: [0.6, 0.6, 0.4], slope: 0.55 },
  plain: { low: "aerial_grass_rock", high: "dry_ground_01", lowC: "#d0d48c", highC: "#dcc79c", fog: "#dfe3da", sun: [0.6, 0.55, 0.4], slope: 0.4 },
  delta: { low: "dry_ground_01", high: "aerial_grass_rock", lowC: "#9c8a6c", highC: "#93a368", fog: "#d5dfdc", sun: [0.5, 0.65, 0.4], slope: 0.4 },
  desert: { low: "aerial_sand", high: "aerial_sand", lowC: "#f0cf98", highC: "#ffe0ac", fog: "#efdfc2", sun: [0.75, 0.38, 0.3], slope: 0.5 },
  plateau: { low: "dry_ground_01", high: "rocky_terrain_02", lowC: "#b98f6a", highC: "#8f7a66", fog: "#e0dacb", sun: [0.6, 0.55, 0.4], slope: 0.25 },
  ghats: { low: "aerial_grass_rock", high: "rocky_terrain_02", lowC: "#93b06a", highC: "#8c8f77", fog: "#ccd8d4", sun: [0.6, 0.6, 0.4], slope: 0.7 },
};

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

function Instances({ node, places }: { node: THREE.Object3D | undefined; places: THREE.Matrix4[] }) {
  const foliageShadows = useExploration((s) => s.quality) === "high" && places.length < 700;
  const group = useMemo(() => {
    const g = new THREE.Group();
    node?.traverse((o) => {
      const src = o as THREE.Mesh;
      if (!src.isMesh || !places.length) return;
      const im = new THREE.InstancedMesh(src.geometry, src.material, places.length);
      places.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = foliageShadows;
      im.receiveShadow = true;
      im.computeBoundingSphere();
      g.add(im);
    });
    return g;
  }, [node, places, foliageShadows]);
  useEffect(() => () => group.children.forEach((c) => (c as THREE.InstancedMesh).dispose()), [group]);
  return <primitive object={group} />;
}

function Ground({ site, geo }: { site: FieldSite; geo: THREE.BufferGeometry }) {
  const look = LOOK[site.stop.biome];
  const rep: [number, number] = [site.half[0] / 9, site.half[1] / 9];
  const low = usePbr(look.low, rep);
  const high = usePbr(look.high, rep);
  const alpine = site.stop.biome === "alpine";
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ map: low.map, normalMap: low.normalMap, roughness: 1, vertexColors: true });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.mapHigh = { value: high.map };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float blend;\nvarying float vBlend;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBlend = blend;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform sampler2D mapHigh;\nvarying float vBlend;")
        .replace("#include <map_fragment>", `
          vec4 a = texture2D(map, vMapUv);
          vec4 a2 = texture2D(map, vMapUv * 0.13);
          vec4 b = texture2D(mapHigh, vMapUv * 0.7);
          vec3 c = mix(mix(a.rgb, a2.rgb, 0.35), b.rgb, vBlend);
          diffuseColor.rgb *= mix(c, vec3(dot(c, vec3(0.34))), ${alpine ? "0.88" : "0.25"}) * ${alpine ? "2.1" : "1.75"};`);
    };
    m.customProgramCacheKey = () => `field-${alpine}`;
    return m;
  }, [low, high, alpine]);
  return <mesh geometry={geo} material={mat} receiveShadow />;
}

function River({ site, path }: { site: FieldSite; path: RiverPath }) {
  const geo = useMemo(() => {
    const v: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    let L = 0;
    const pts = path.pts;
    const base = site.terrain.meta.min_m < 0 ? 0 : site.terrain.meta.min_m;
    const k = site.stop.exaggeration / FIELD_SCALE;
    // surface follows a smoothed bed so it never shows steps
    let ys = pts.map((p) => (site.waterY !== null ? site.waterY : (p.m - base) * k - 0.35));
    for (let n = 0; n < 8; n++) ys = ys.map((y, i) => (i && i < ys.length - 1 ? (ys[i - 1] + y * 2 + ys[i + 1]) / 4 : y));
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = -(b.z - a.z) / l;
      const nz = (b.x - a.x) / l;
      if (i) L += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
      for (const s of [-1, 1]) {
        v.push(p.x + nx * s * path.width * 1.15, ys[i], p.z + nz * s * path.width * 1.15);
        uv.push(s < 0 ? 0 : path.width / 5, L / 10);
      }
      if (i) {
        const n = i * 2;
        idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [site, path]);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const x = c.getContext("2d")!;
    x.fillStyle = { alpine: "#9fb4b5", hills: "#6f9a98", plain: "#8f9a7c", delta: "#7f8a70", desert: "#888", plateau: "#7d8f86", ghats: "#6f948c" }[site.stop.biome];
    x.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 260; i++) {
      x.fillStyle = `rgba(245,250,248,${Math.random() * 0.2})`;
      x.fillRect(Math.random() * 128, Math.random() * 256, 1.5 + Math.random() * 2, 8 + Math.random() * 34);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [site.stop.biome]);
  useFrame((_, dt) => {
    const speed = { alpine: 0.55, hills: 0.35, plain: 0.08, delta: 0.05, desert: 0, plateau: 0.15, ghats: 0.3 }[site.stop.biome];
    if (!reducedMotion()) tex.offset.y -= dt * speed;
  });
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial map={tex} roughness={0.12} metalness={0.05} side={THREE.DoubleSide} transparent opacity={0.94} />
    </mesh>
  );
}

/** Rain streaks around the camera. Their number follows the simplified rain index at the player's position. */
function Rain({ site, on }: { site: FieldSite; on: boolean }) {
  const ref = useRef<THREE.LineSegments>(null);
  const N = QUALITY[useExploration((s) => s.quality)].shadows ? 1600 : 600;
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    return g;
  }, [N]);
  const drops = useMemo(() => Array.from({ length: N }, (_, i) => [((i * 73) % 100) / 2.5 - 20, ((i * 37) % 160) / 10, ((i * 91) % 100) / 2.5 - 20]), [N]);
  const rainAt = useMemo(() => {
    const m = monsoonTransect(site.terrain);
    return (x: number) => {
      const i = Math.max(0, Math.min(79, Math.round((x / site.half[0] / 2 + 0.5) * 79)));
      let s = 0;
      let n = 0;
      for (let k = Math.max(0, i - 6); k <= Math.min(79, i + 6); k++, n++) s += m.rain[k];
      return s / n / 24;
    };
  }, [site]);
  useFrame(({ camera, clock }, dt) => {
    if (!ref.current) return;
    ref.current.visible = on;
    if (!on) return;
    const p = geo.attributes.position as THREE.BufferAttribute;
    const active = Math.floor(N * Math.max(0.03, Math.min(1, rainAt(playerLive.x))));
    const t = clock.elapsedTime;
    for (let i = 0; i < N; i++) {
      const d = drops[i];
      const y = 14 - ((d[1] + t * 13) % 16);
      if (i < active) {
        const x = camera.position.x + d[0] + y * -0.12;
        p.setXYZ(i * 2, x, camera.position.y + y, camera.position.z + d[2]);
        p.setXYZ(i * 2 + 1, x - 0.07, camera.position.y + y + 0.5, camera.position.z + d[2]);
      } else {
        p.setXYZ(i * 2, 0, -999, 0);
        p.setXYZ(i * 2 + 1, 0, -999, 0);
      }
    }
    p.needsUpdate = true;
    void dt;
  });
  return (
    <lineSegments ref={ref} geometry={geo} frustumCulled={false} visible={false}>
      <lineBasicMaterial color="#cfdde6" transparent opacity={0.5} />
    </lineSegments>
  );
}

/** Streaks showing the south-west monsoon wind climbing the escarpment (schematic). */
function Wind({ site, on }: { site: FieldSite; on: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const N = 70;
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.visible = on;
    if (!on) return;
    for (let i = 0; i < N; i++) {
      const z = playerLive.z + ((i * 47) % 120) - 60;
      const u = ((i * 0.137 + clock.elapsedTime * (reducedMotion() ? 0.01 : 0.05)) % 1) * 2 - 1;
      const x = playerLive.x + u * 150;
      const y = site.height(x, z) + 5 + ((i * 13) % 9);
      const y2 = site.height(x + 6, z) + 5 + ((i * 13) % 9);
      q.setFromAxisAngle(Z_AXIS, Math.atan2(y2 - y, 6));
      ref.current.setMatrixAt(i, m.compose(V.set(x, y, z), q, ONE));
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false} visible={false}>
      <boxGeometry args={[7, 0.12, 0.12]} />
      <meshBasicMaterial color="#e6f4ff" transparent opacity={0.4} toneMapped={false} />
    </instancedMesh>
  );
}
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const V = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

export function FieldScene({ site, monsoon }: { site: FieldSite; monsoon: boolean }) {
  const nature = useWorldModel("nature");
  const look = LOOK[site.stop.biome];
  const { half, height } = site;
  const geo = useMemo(() => {
    const n = 230;
    const g = new THREE.PlaneGeometry(half[0] * 2, half[1] * 2, n, n);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const nor = g.attributes.normal as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const blend = new Float32Array(p.count);
    const lo = new THREE.Color(look.lowC);
    const hi = new THREE.Color(look.highC);
    const c = new THREE.Color();
    let top = -Infinity;
    for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
    for (let i = 0; i < p.count; i++) {
      const steep = 1 - nor.getY(i);
      const alt = p.getY(i) / Math.max(1, top);
      // snow lies high and on gentler ground; rock shows on steep slopes
      const b = site.stop.biome === "alpine" ? THREE.MathUtils.clamp((alt - 0.28) * 4 - steep * 1.1, 0, 1) : THREE.MathUtils.clamp((steep - look.slope * 0.35) * 5, 0, 1);
      blend[i] = b;
      const v = 0.92 + 0.12 * Math.sin(p.getX(i) * 0.05) * Math.cos(p.getZ(i) * 0.043);
      c.copy(lo).lerp(hi, b).multiplyScalar(v);
      if (site.stop.biome === "alpine" && b > 0.6) c.multiplyScalar(2.2);
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("blend", new THREE.BufferAttribute(blend, 1));
    return g;
  }, [half, height, look, site.stop.biome]);

  const collision = useMemo(() => {
    const walls = ([[2, half[1] * 2, -half[0] + 8, 0], [2, half[1] * 2, half[0] - 8, 0], [half[0] * 2, 2, 0, -half[1] + 8], [half[0] * 2, 2, 0, half[1] - 8]] as const).map(([w, d, x, z]) => new THREE.BoxGeometry(w, 900, d).translate(x, 200, z));
    return [geo, ...walls];
  }, [geo, half]);
  useCollision(collision);

  const plants = useMemo(() => {
    const r = rng(31);
    const out: Record<string, THREE.Matrix4[]> = { Conifer: [], Broadleaf: [], Mangrove: [], Shrub: [], Boulder: [] };
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const water = (x: number, z: number) => site.rivers.some((rv) => rv.pts.some((p) => Math.abs(p.x - x) < rv.width + 2.5 && Math.hypot(p.x - x, p.z - z) < rv.width + 2.5));
    const put = (kind: string, n: number, s0: number, s1: number, accept: (x: number, z: number, y: number, steep: number) => boolean, near = false) => {
      for (let tries = 0, k = 0; k < n && tries < n * 6; tries++) {
        const spread = near ? 130 : 1;
        const x = near ? site.def.spawn.pos[0] + (r() - 0.5) * spread * 2 : (r() - 0.5) * 2 * (half[0] - 10);
        const z = near ? site.def.spawn.pos[2] + (r() - 0.5) * spread * 2 : (r() - 0.5) * 2 * (half[1] - 10);
        if (Math.abs(x) > half[0] - 8 || Math.abs(z) > half[1] - 8) continue;
        if (Math.hypot(x - site.def.spawn.pos[0], z - site.def.spawn.pos[2]) < 5) continue;
        const y = height(x, z);
        const steep = Math.hypot(height(x + 2, z) - y, height(x, z + 2) - y) / 2;
        if (!accept(x, z, y, steep) || water(x, z)) continue;
        const s = s0 + r() * (s1 - s0);
        q.setFromEuler(e.set(0, r() * 6.28, 0));
        out[kind].push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.1, z), q, new THREE.Vector3(s, s * (0.8 + r() * 0.4), s)));
        k++;
      }
    };
    const b = site.stop.biome;
    if (b === "alpine") {
      put("Boulder", 900, 0.3, 1.6, (_x, _z, _y, s) => s < 0.9);
      put("Boulder", 420, 0.12, 0.7, () => true, true);
    } else if (b === "hills") {
      put("Conifer", 900, 0.35, 0.7, (_x, _z, _y, s) => s < 0.8);
      put("Broadleaf", 420, 0.35, 0.6, (_x, _z, _y, s) => s < 0.5);
      put("Broadleaf", 90, 0.5, 0.9, (_x, _z, _y, s) => s < 0.5, true);
      put("Boulder", 260, 0.12, 0.8, () => true, true);
      put("Shrub", 420, 0.5, 1.1, () => true, true);
    } else if (b === "plain") {
      put("Broadleaf", 520, 0.4, 0.8, () => true);
      put("Broadleaf", 50, 0.6, 1, () => true, true);
      put("Shrub", 800, 0.4, 1, () => true, true);
    } else if (b === "delta") {
      put("Mangrove", 900, 0.6, 1.3, () => true);
      put("Mangrove", 420, 0.6, 1.2, () => true, true);
    } else if (b === "desert") {
      put("Shrub", 420, 0.5, 1.1, (_x, _z, _y, s) => s < 0.3, true);
    } else if (b === "plateau") {
      put("Boulder", 500, 0.2, 1.4, () => true);
      put("Shrub", 900, 0.5, 1.2, () => true, true);
      put("Broadleaf", 170, 0.35, 0.6, () => true);
    } else {
      // windward and crest forest is dense, the land behind the crest is open
      const crest = site.gauges!.crest.pos[0];
      put("Broadleaf", 1100, 0.45, 0.95, (x, _z, _y, s) => s < 1 && (x < crest + 25 || r() < 0.1));
      put("Shrub", 800, 0.5, 1.1, () => true, true);
      put("Boulder", 120, 0.2, 0.9, () => true, true);
    }
    return out;
  }, [site, half, height]);

  const stand = (p: V3, lift: number): V3 => [p[0], p[1] - lift, p[2]];
  const post = nature.node("MeasurePost");
  const props = useMemo(() => {
    const clone = (n: string, p: V3, yaw = 0) => {
      const o = nature.node(n)!.clone(true);
      o.position.set(...p);
      o.rotation.y = yaw;
      return o;
    };
    const list = site.line.posts.map((p) => clone("MeasurePost", stand(p, 1.5)));
    list.push(clone("Signpost", stand(site.sign, 2), Math.atan2(site.def.spawn.pos[0] - site.sign[0], site.def.spawn.pos[2] - site.sign[2])));
    if (site.gauges) for (const g of Object.values(site.gauges)) list.push(clone("RainGauge", stand(g.pos, 1.4)));
    return list;
  }, [nature, site, post]);

  return (
    <>
      <SkyLighting intensity={monsoon ? 0.5 : 0.85} />
      <hemisphereLight args={[monsoon ? "#cdd8dc" : "#f4f8ff", "#8b846c", 0.55]} />
      <FollowSun dir={look.sun} intensity={monsoon ? 1.1 : 3.1} color={monsoon ? "#dfe8ec" : "#fff0d6"} range={70} />
      <Ground site={site} geo={geo} />
      {site.waterY !== null && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, site.waterY, 0]}>
          <planeGeometry args={[half[0] * 2, half[1] * 2]} />
          <meshStandardMaterial color="#748268" roughness={0.12} transparent opacity={0.92} />
        </mesh>
      )}
      {site.rivers.map((r, i) => (
        <River key={i} site={site} path={r} />
      ))}
      {Object.entries(plants).map(([k, places]) => places.length > 0 && <Instances key={`${site.stop.id}-${k}`} node={nature.node(k)} places={places} />)}
      {props.map((o, i) => (
        <primitive key={`${site.stop.id}-${i}`} object={o} />
      ))}
      {site.gauges && (
        <>
          {Object.values(site.gauges).map((g, i) => (
            <mesh key={i} position={[g.pos[0], g.pos[1] - 0.38 + (0.45 * (monsoon ? g.index : 2)) / 200, g.pos[2]]}>
              <cylinderGeometry args={[0.13, 0.13, Math.max(0.01, (0.45 * (monsoon ? g.index : 2)) / 100), 18]} />
              <meshStandardMaterial color="#2f7fd1" roughness={0.1} />
            </mesh>
          ))}
          <Rain site={site} on={monsoon} />
          <Wind site={site} on={monsoon} />
        </>
      )}
    </>
  );
}

export const fieldFog = (stop: FieldStop): [string, number, number] => [LOOK[stop.biome].fog, stop.biome === "alpine" || stop.biome === "hills" ? 160 : 110, stop.biome === "delta" ? 620 : 1150];
