/** Mohenjo-daro at street level: the Blender environment, its water, drain covers and artefacts (reconstruction). */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { FollowSun, useCollision } from "../components/exploration/ExplorationCanvas";
import { useWorldModel } from "../components/exploration/worldModel";
import { SkyLighting } from "../components/world/realism";
import type { V3, WorldDef } from "../features/exploration/types";

export const MOHENJO: WorldDef = {
  id: "mohenjo-daro",
  subject: "history",
  title: "Mohenjo-daro",
  intro: "You are standing on the main street of Mohenjo-daro, about four and a half thousand years ago. Walk north between the brick houses. Look for drains, wells, a courtyard house, and the raised mound to the west.",
  spawn: { pos: [0, 0.05, 46], yaw: 0 },
  player: { walkSpeed: 3.2, runSpeed: 7 },
  thirdPerson: true,
  scaleNote: "Human scale, in metres. A reconstruction: wall heights, roofs, the number of houses and the distance to the western mound are inferred or shortened.",
  waypoints: [
    { id: "street", label: "Main street", pos: [0, 0.05, 30], yaw: 0 },
    { id: "drain", label: "Covered drain", pos: [-2.1, 0.05, 9], yaw: 295, pitch: -0.75 },
    { id: "well", label: "Street well", pos: [5.6, 0.05, 2.4], yaw: 48, pitch: -0.2 },
    { id: "house", label: "Courtyard house", pos: [7.4, 0.1, -11.8], yaw: 142 },
    { id: "artefacts", label: "Artefact benches", pos: [-9.5, 0.05, 0.2], yaw: 180 },
    { id: "citadel", label: "Western mound (stairs)", pos: [-44, 0.05, 2], yaw: 270 },
    { id: "bath", label: "Great Bath", pos: [-87.5, 6.2, -8], yaw: 270 },
    { id: "granary", label: "Great Hall podium", pos: [-86, 6.1, 16], yaw: 240 },
  ],
};

export interface SpotDef {
  id: string;
  title: string;
  prompt: string;
  pos: V3;
  range: number;
  facts: string[];
  type?: "inspect" | "reveal" | "pickup" | "enter" | "measure" | "activate";
  through?: boolean;
}

export const MOHENJO_SPOTS: SpotDef[] = [
  { id: "street", title: "Main street and side lane", prompt: "Compare the main street with the lane", pos: [0, 1.3, 21.2], range: 6, facts: ["grid", "bricks"] },
  { id: "drain", title: "Covered street drain", prompt: "Lift the drain covers", pos: [-3.4, 0.35, 8], range: 3.6, facts: ["drains"], type: "reveal", through: true },
  { id: "well", title: "Brick-lined well", prompt: "Look into the well", pos: [8.2, 0.8, 0.1], range: 3.6, facts: ["wells"], through: true },
  { id: "house", title: "Courtyard house", prompt: "Inspect the courtyard", pos: [9.1, 0.9, -9.6], range: 4.2, facts: ["wells", "bricks", "model"], through: true },
  { id: "seal", title: "Seal", prompt: "Pick up the seal", pos: [-12.4, 1.0, 2.4], range: 2.6, facts: ["seals", "script"], type: "pickup", through: true },
  { id: "weights", title: "Cubical weights", prompt: "Pick up the weights", pos: [-10.5, 1.0, 2.4], range: 2.6, facts: ["weights"], type: "pickup", through: true },
  { id: "beads", title: "Carnelian beads", prompt: "Pick up the beads", pos: [-8.6, 1.0, 2.4], range: 2.6, facts: ["trade"], type: "pickup", through: true },
  { id: "pottery", title: "Painted pottery", prompt: "Pick up the pot", pos: [-6.7, 1.1, 2.4], range: 2.6, facts: ["model"], type: "pickup", through: true },
  { id: "citadel", title: "Western mound (citadel)", prompt: "Look back over the city from the mound", pos: [-63, 7.2, 2], range: 5, facts: ["citadel", "model"], through: true },
  { id: "bath", title: "The Great Bath", prompt: "Inspect the Great Bath", pos: [-92, 6.9, -8], range: 5.5, facts: ["bath", "bath_use"], through: true },
  { id: "granary", title: "So-called 'Granary' (Great Hall)", prompt: "Inspect the brick podium", pos: [-92.5, 7.2, 19], range: 6, facts: ["granary"], through: true },
  { id: "stupa", title: "Later Buddhist stupa", prompt: "Inspect the later stupa", pos: [-84, 7.6, -24], range: 6, facts: ["stupa"], through: true },
];

/** Animal motif only. Real Indus signs are not imitated. */
function sealTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#cfc6b2";
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    x.fillStyle = `rgba(80,66,48,${Math.random() * 0.1})`;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  x.strokeStyle = x.fillStyle = "#5b503f";
  x.lineWidth = 6;
  x.strokeRect(14, 14, 228, 228);
  x.beginPath(); // one-horned animal in profile, simplified
  x.moveTo(58, 150);
  x.quadraticCurveTo(70, 118, 120, 122);
  x.quadraticCurveTo(160, 120, 172, 104);
  x.quadraticCurveTo(178, 84, 200, 88);
  x.quadraticCurveTo(216, 96, 212, 112);
  x.quadraticCurveTo(196, 118, 190, 130);
  x.quadraticCurveTo(186, 156, 172, 166);
  x.lineTo(170, 214);
  x.lineTo(156, 214);
  x.lineTo(152, 174);
  x.quadraticCurveTo(120, 184, 92, 172);
  x.lineTo(86, 214);
  x.lineTo(70, 214);
  x.lineTo(68, 168);
  x.quadraticCurveTo(58, 164, 58, 150);
  x.fill();
  x.lineWidth = 7;
  x.beginPath();
  x.moveTo(190, 86);
  x.quadraticCurveTo(196, 50, 220, 44);
  x.stroke();
  x.beginPath();
  x.moveTo(60, 146);
  x.quadraticCurveTo(44, 168, 48, 196);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let sealTex: THREE.Texture | null = null;
const getSeal = () => (sealTex ??= sealTexture());

/** Artefacts about 4x life size so they can be examined (stated in the panel). */
export function Artefact({ id }: { id: string }) {
  if (id === "seal")
    return (
      <group>
        <mesh castShadow>
          <boxGeometry args={[0.34, 0.07, 0.34]} />
          <meshStandardMaterial color="#cfc6b2" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.0355, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.33, 0.33]} />
          <meshStandardMaterial map={getSeal()} roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <sphereGeometry args={[0.07, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          <meshStandardMaterial color="#c4baa5" roughness={0.6} />
        </mesh>
      </group>
    );
  if (id === "weights")
    return (
      <group>
        {[0.26, 0.19, 0.14, 0.1, 0.07].map((s, i) => (
          <mesh key={s} position={[-0.32 + i * 0.17 + (i ? -0.02 * i : 0), s / 2 - 0.1, (i % 2) * 0.05]} rotation={[0, i * 0.2, 0]} castShadow>
            <boxGeometry args={[s, s, s]} />
            <meshStandardMaterial color={["#c9bd9c", "#b9ab88", "#d2c7a8", "#a99a78", "#cdbf9a"][i]} roughness={0.35} />
          </mesh>
        ))}
      </group>
    );
  if (id === "beads")
    return (
      <group>
        {Array.from({ length: 22 }, (_, i) => {
          const a = (i / 22) * Math.PI * 2;
          const long = i % 5 === 0;
          return (
            <mesh key={i} position={[Math.cos(a) * 0.25, -0.05, Math.sin(a) * 0.2]} rotation={[Math.PI / 2, 0, -a]} castShadow>
              <capsuleGeometry args={[0.024, long ? 0.06 : 0.018, 6, 12]} />
              <meshPhysicalMaterial color={long ? "#a8330f" : "#c9501c"} roughness={0.18} clearcoat={0.7} />
            </mesh>
          );
        })}
      </group>
    );
  return (
    <mesh position={[0, -0.2, 0]} castShadow>
      <latheGeometry args={[[[0.01, 0], [0.15, 0], [0.26, 0.14], [0.29, 0.28], [0.22, 0.42], [0.13, 0.48], [0.12, 0.52], [0.17, 0.56], [0.15, 0.555], [0.1, 0.5]].map(([r, h]) => new THREE.Vector2(r, h)), 36]} />
      <meshStandardMaterial color="#a8512f" roughness={0.75} side={THREE.DoubleSide} />
    </mesh>
  );
}

export function MohenjoScene({ lifted }: { lifted: boolean }) {
  const model = useWorldModel("mohenjo_daro");
  useCollision(model.collision);
  const covers = useMemo(() => [1, 2, 3, 4].map((i) => model.node(`DrainCover_0${i}`)).filter(Boolean) as THREE.Object3D[], [model]);
  const home = useMemo(() => covers.map((c) => c.position.clone()), [covers]);
  const t = useRef(0);
  const water = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 32;
    c.height = 128;
    const x = c.getContext("2d")!;
    x.fillStyle = "#54675f";
    x.fillRect(0, 0, 32, 128);
    for (let i = 0; i < 60; i++) {
      x.fillStyle = `rgba(190,205,190,${Math.random() * 0.25})`;
      x.fillRect(Math.random() * 32, Math.random() * 128, 1 + Math.random() * 2, 6 + Math.random() * 14);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.repeat.set(1, 20);
    return tex;
  }, []);
  useFrame((_, dt) => {
    t.current = THREE.MathUtils.damp(t.current, lifted ? 1 : 0, 3, dt);
    covers.forEach((c, i) => {
      const k = THREE.MathUtils.clamp(t.current * 1.6 - i * 0.2, 0, 1);
      c.position.set(home[i].x - 0.95 * k, home[i].y + Math.sin(k * Math.PI) * 0.4 + 0.02 * k, home[i].z);
      c.rotation.z = k * 0.12;
    });
    water.offset.y -= dt * 0.25;
  });
  return (
    <>
      <SkyLighting intensity={0.75} />
      <hemisphereLight args={["#fff3dc", "#a5794f", 0.55]} />
      <FollowSun dir={[0.75, 0.62, 0.45]} intensity={3.1} color="#ffe6bf" range={38} />
      <primitive object={model.scene} />
      <mesh position={[-3.4, -0.3, -2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.58, 116]} />
        <meshStandardMaterial map={water} roughness={0.15} />
      </mesh>
      {(["seal", "weights", "beads", "pottery"] as const).map((id) => {
        const s = MOHENJO_SPOTS.find((x) => x.id === id)!;
        return (
          <group key={id} position={[s.pos[0], id === "pottery" ? 1.13 : id === "weights" ? 1.02 : 1.0, s.pos[2]]}>
            <Artefact id={id} />
          </group>
        );
      })}
    </>
  );
}

/** Cross-section shown when the covers are lifted. Proportions follow the model; exact sizes vary by street. */
export function DrainSection() {
  return (
    <figure className="card-paper">
      <svg viewBox="0 0 300 130" className="w-full" role="img" aria-label="Cross-section: stone slabs over a brick-lined channel carrying water below street level, joined by a smaller drain from a house">
        <rect x="0" y="40" width="300" height="90" fill="#d9bd92" />
        <rect x="110" y="40" width="80" height="78" fill="#b8734b" />
        <rect x="126" y="46" width="48" height="60" fill="#3a2c22" />
        <rect x="126" y="88" width="48" height="18" fill="#5b87a0" />
        <rect x="100" y="30" width="100" height="12" fill="#c9bda6" stroke="#6b5a45" />
        <path d="M0 62 L126 74" stroke="#b8734b" strokeWidth="13" />
        <path d="M0 62 L126 74" stroke="#5b87a0" strokeWidth="5" />
        <g fontSize="9" fill="#3b2f22">
          <text x="204" y="39">removable slab</text>
          <text x="196" y="72">brick lining</text>
          <text x="196" y="100">flowing waste water</text>
          <text x="6" y="54">drain from a house</text>
        </g>
        {[92, 97, 102].map((y, i) => (
          <path key={y} d={`M${132 + i * 12} ${y} q6 -3 12 0`} stroke="#dbeaf2" fill="none" />
        ))}
      </svg>
      <figcaption className="text-[11px] text-slate-600">Cross-section of the covered drain. Covers and house connections are documented; the sizes drawn here are illustrative.</figcaption>
    </figure>
  );
}
