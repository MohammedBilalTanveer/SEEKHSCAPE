/** Dholavira and Sanchi as walkable places. Two separate Blender environments; nothing is shared between them. */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { FollowSun, useCollision } from "../components/exploration/ExplorationCanvas";
import { useWorldModel } from "../components/exploration/worldModel";
import { SkyLighting, usePbr } from "../components/world/realism";
import type { WorldDef } from "../features/exploration/types";
import { DHOLAVIRA, SANCHI, SEASON_FILL, type DholaviraSeason, type SanchiPhase } from "../features/history/india/sites";
import type { SpotDef } from "./MohenjoDaroWorld";

export const DHOLAVIRA_WORLD: WorldDef = {
  id: "dholavira",
  subject: "history",
  title: "Dholavira",
  intro: "You are in Dholavira, a stone city in dry Kachchh, between two streams that flow only in the rains. The castle stands to the south. Follow the water: the streams, the dams and the great reservoirs.",
  spawn: { pos: [20, 0.05, 112], yaw: 180 },
  player: { walkSpeed: 5.5, runSpeed: 13 },
  thirdPerson: true,
  scaleNote: "True scale in metres (the walled city is about 771 x 617 m). Wall heights, gates, house plans and reservoir positions are simplified or inferred. Use the guided stops for long distances.",
  waypoints: [
    { id: "ground", label: "Open ground", pos: [20, 0.05, 112], yaw: 180 },
    { id: "castle", label: "Castle north gate", pos: [20, 0.05, 144], yaw: 180 },
    { id: "castle-top", label: "On the castle", pos: [20, 8.1, 184], yaw: 0 },
    { id: "reservoir", label: "Eastern reservoir", pos: [91, 0.05, 166], yaw: 90 },
    { id: "bailey", label: "Bailey", pos: [-110, 0.05, 146], yaw: 180 },
    { id: "middle-town", label: "Middle town", pos: [0, 0.05, 70], yaw: 0 },
    { id: "lower-town", label: "Lower town", pos: [164, 0.05, -8], yaw: 90 },
    { id: "stream", label: "Mansar stream", pos: [0, 0.05, -344], yaw: 0 },
    { id: "dam", label: "Check dam", pos: [432, 0.05, -350], yaw: 60 },
  ],
};

export const DHOLAVIRA_WALK_SPOTS: SpotDef[] = [
  { id: "ground", title: "Open ground (function debated)", prompt: "Look across the open ground", pos: [20, 1.4, 101], range: 8, facts: ["ground"], through: true },
  { id: "castle", title: "Castle (citadel)", prompt: "Look out from the castle", pos: [20, 9.4, 190], range: 7, facts: ["layout", "stone"], through: true },
  { id: "signboard", title: "Find spot of the ten large signs", prompt: "Inspect where the signs were found", pos: [10.8, 8.6, 162], range: 7, facts: ["signboard"], through: true },
  { id: "reservoir", title: "Eastern reservoir", prompt: "Inspect the reservoir and its steps", pos: [97, 0.9, 166], range: 6.5, facts: ["reservoirs"], through: true },
  { id: "bailey", title: "Bailey", prompt: "Inspect the bailey wall", pos: [-110, 1.5, 151], range: 7, facts: ["layout"], through: true },
  { id: "middle-town", title: "Middle town", prompt: "Compare these stone streets", pos: [0, 1.4, 60], range: 8, facts: ["layout", "size", "stone"], through: true },
  { id: "lower-town", title: "Lower town", prompt: "Inspect the lower town", pos: [176, 1.4, -8], range: 9, facts: ["layout"], through: true },
  { id: "stream", title: "Seasonal stream (Mansar)", prompt: "Inspect the stream bed", pos: [0, 0.4, -356], range: 9, facts: ["setting"], through: true },
  { id: "dam", title: "Check dam", prompt: "Inspect the check dam", pos: [444, 1.2, -356], range: 12, facts: ["dams"], through: true },
];

export function DholaviraWalkScene({ season }: { season: DholaviraSeason }) {
  const model = useWorldModel("dholavira");
  useCollision(model.collision);
  const fill = SEASON_FILL[season];
  const pools = useRef<(THREE.Mesh | null)[]>([]);
  const streams = useRef<(THREE.Mesh | null)[]>([]);
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!;
    x.fillStyle = "#5f8a8c";
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 160; i++) {
      x.fillStyle = `rgba(215,232,226,${Math.random() * 0.16})`;
      x.fillRect(Math.random() * 128, Math.random() * 128, 8 + Math.random() * 26, 1.5);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(60, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useFrame((_, dt) => {
    DHOLAVIRA.reservoirs.forEach((r, i) => {
      const m = pools.current[i];
      if (m) m.position.y = THREE.MathUtils.damp(m.position.y, -r.depth + r.depth * fill.reservoir, 0.9, dt);
    });
    streams.current.forEach((m) => {
      if (m) m.position.y = THREE.MathUtils.damp(m.position.y, fill.streamFlowing ? -0.5 : -2.2, 0.9, dt);
    });
    if (fill.streamFlowing) tex.offset.x += dt * 0.5;
  });
  const monsoon = season === "monsoon";
  return (
    <>
      <SkyLighting intensity={monsoon ? 0.55 : 0.85} />
      <hemisphereLight args={[monsoon ? "#dfe6ea" : "#fff2d8", "#a58a66", 0.6]} />
      <FollowSun dir={[0.5, 0.75, 0.4]} intensity={monsoon ? 1.7 : 3.3} color={monsoon ? "#eef1f2" : "#ffe9c4"} range={55} />
      <primitive object={model.scene} />
      {DHOLAVIRA.reservoirs.map((r, i) => (
        <mesh key={r.id} ref={(m) => (pools.current[i] = m)} rotation={[-Math.PI / 2, 0, 0]} position={[(r.rect[0] + r.rect[2]) / 2, -r.depth + 0.3, (r.rect[1] + r.rect[3]) / 2]}>
          <planeGeometry args={[r.rect[2] - r.rect[0], r.rect[3] - r.rect[1]]} />
          <meshStandardMaterial color="#4f7f83" roughness={0.06} metalness={0.1} transparent opacity={0.88} />
        </mesh>
      ))}
      {DHOLAVIRA.streams.map((s, i) => (
        <mesh key={s.id} ref={(m) => (streams.current[i] = m)} rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.2, s.z]}>
          <planeGeometry args={[1240, 29]} />
          <meshStandardMaterial map={tex} roughness={0.1} transparent opacity={0.9} />
        </mesh>
      ))}
    </>
  );
}

export const SANCHI_WORLD: WorldDef = {
  id: "sanchi",
  subject: "history",
  title: "The Great Stupa at Sanchi",
  intro: "You are approaching the Great Stupa on Sanchi hill. Walk through the south gateway, circle the dome on the stone path, climb the stairs to the terrace, and find out who built each part.",
  spawn: { pos: [1.2, 0.05, 56], yaw: 0 },
  player: { walkSpeed: 3, runSpeed: 6.5 },
  thirdPerson: true,
  scaleNote: "True scale: the dome is about 36.6 m across and 16.5 m high. Terrace height, railing radius and gateway height are approximate. The gateways' carved reliefs are not reproduced.",
  waypoints: [
    { id: "approach", label: "Southern approach", pos: [1.2, 0.05, 56], yaw: 0 },
    { id: "torana-south", label: "South gateway", pos: [1.0, 0.05, 37], yaw: 0 },
    { id: "pillar", label: "Ashokan pillar", pos: [9, 0.05, 35.5], yaw: 0 },
    { id: "path", label: "Processional path (west)", pos: [-24.5, 0.1, 0], yaw: 20 },
    { id: "stairs", label: "Foot of the stairs", pos: [7.6, 0.1, 23], yaw: 270 },
    { id: "terrace", label: "On the terrace", pos: [0, 4.4, 20], yaw: 0 },
    { id: "north", label: "North gateway", pos: [1.0, 0.05, -38], yaw: 180 },
  ],
};

export const SANCHI_WALK_SPOTS: SpotDef[] = [
  { id: "torana-south", title: "South gateway (torana)", prompt: "Inspect the south gateway", pos: [0, 2.2, 30.5], range: 8, facts: ["toranas", "torana_height"], through: true },
  { id: "pillar", title: "Ashokan pillar (stump)", prompt: "Inspect the pillar stump", pos: [9, 1.5, 31], range: 5, facts: ["pillar", "inscriptions"], through: true },
  { id: "vedika", title: "Ground railing (vedika)", prompt: "Inspect the stone railing", pos: [-27.3, 1.6, 0], range: 5, facts: ["parts", "shunga_phase"], through: true },
  { id: "anda", title: "Dome (anda)", prompt: "Inspect the dome's stone casing", pos: [0, 5.6, 18.2], range: 4, facts: ["dimensions", "shunga_phase"], through: true },
  { id: "medhi", title: "Terrace (medhi)", prompt: "Inspect the raised terrace", pos: [6.5, 5.3, 20.3], range: 5, facts: ["parts"], through: true },
  { id: "harmika", title: "Harmika and umbrellas", prompt: "Look up at the harmika and umbrellas", pos: [-6, 7.2, 17.4], range: 5, facts: ["parts"], through: true },
  { id: "torana-north", title: "North gateway", prompt: "Inspect the north gateway", pos: [0, 2.2, -30.5], range: 8, facts: ["toranas"], through: true },
];

export function SanchiWalkScene({ phase }: { phase: SanchiPhase }) {
  const model = useWorldModel("sanchi");
  useCollision(model.collision);
  const brick = usePbr("red_bricks_04", [40, 12]);
  const gates = useMemo(() => ["south", "north", "east", "west"].map((d) => model.node(`Torana_${d}`)).filter(Boolean) as THREE.Object3D[], [model]);
  useEffect(() => {
    for (const g of gates) g.visible = phase === "satavahana";
    // In the Ashokan phase the later stone work turns into a ghost so the brick dome inside it can be seen.
    model.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m || m.name !== "sandstone") return;
      m.transparent = phase === "ashoka";
      m.opacity = phase === "ashoka" ? 0.13 : 1;
      m.depthWrite = phase !== "ashoka";
      m.needsUpdate = true;
    });
  }, [phase, gates, model]);
  return (
    <>
      <SkyLighting intensity={0.8} />
      <hemisphereLight args={["#fff5e2", "#8b7d5a", 0.5]} />
      <FollowSun dir={[0.55, 0.7, 0.6]} intensity={3} color="#ffeccb" range={48} />
      <primitive object={model.scene} />
      {phase === "ashoka" && (
        <mesh position={[0, 0.05, 0]} scale={[1, SANCHI.ashokaDome.height / (SANCHI.ashokaDome.diameter / 2), 1]} castShadow>
          <sphereGeometry args={[SANCHI.ashokaDome.diameter / 2, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial {...brick} color="#e0ab86" roughness={0.95} />
        </mesh>
      )}
    </>
  );
}
