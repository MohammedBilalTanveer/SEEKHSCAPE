/** The walkable science laboratory: room, component shelf, electricity bench and the three further stations. */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { useCollision } from "../components/exploration/ExplorationCanvas";
import { useWorldModel } from "../components/exploration/worldModel";
import { LabAssistant } from "../components/lab/LabAssistant";
import { LabCamera } from "../components/lab/LabCamera";
import { Battery, BatteryBody } from "../components/lab/electricity/Battery";
import { Bulb, BulbBody } from "../components/lab/electricity/Bulb";
import { Switch, SwitchBody } from "../components/lab/electricity/Switch";
import { Wire } from "../components/lab/electricity/Wire";
import { cellLabelMaterial } from "../components/lab/electricity/props";
import { COMPONENT_POSITIONS, WIRE_COLORS } from "../features/circuit/layout";
import type { ComponentKind } from "../features/circuit/circuitTypes";
import { QUALITY, reducedMotion, useExploration } from "../features/exploration/explorationStore";
import type { V3, WorldDef } from "../features/exploration/types";
import { heldPart, KIT, SHELF_POS, useLab } from "../features/lab/labStore";
import { CELL_PARTS, particleSpeed, pendulumStep, phaseAt, RELEASE } from "../features/lab/simulations";
import { missionGuidance } from "../features/missions/guidance";
import { useExperimentStore } from "../store/experimentStore";

export const LAB: WorldDef = {
  id: "science-lab",
  subject: "science",
  title: "Science Laboratory",
  intro: "Welcome to the laboratory. Safety first: this is a low-voltage simulation, so never try these circuits with mains electricity. The component shelf is on your left. Collect the parts, carry them to the bench in front of you, and build the circuit.",
  spawn: { pos: [0, 0.02, 4.6], yaw: 0 },
  player: { radius: 0.24, walkSpeed: 2.1, runSpeed: 3.4 },
  scaleNote: "Human scale. Circuit parts are an enlarged classroom kit so the terminals are easy to see.",
  waypoints: [
    { id: "door", label: "Entrance", pos: [0, 0.02, 4.6], yaw: 0 },
    { id: "shelf", label: "Component shelf", pos: [-5.9, 0.02, 1.7], yaw: 270 },
    { id: "electricity", label: "Electricity bench", pos: [0, 0.02, 1.05], yaw: 0, pitch: -0.55 },
    { id: "workshop", label: "Circuit Workshop bench", pos: [0, 0.02, -2.9], yaw: 0, pitch: -0.35 },
    { id: "physics", label: "Physics station", pos: [4.6, 0.02, 1.9], yaw: 0 },
    { id: "chemistry", label: "Chemistry station", pos: [-4.5, 0.02, -2.9], yaw: 0, pitch: -0.35 },
    { id: "biology", label: "Biology station", pos: [4.7, 0.02, -2.95], yaw: 0, pitch: -0.4 },
  ],
};

export const STATION_POS: Record<"physics" | "chemistry" | "biology" | "workshop", V3> = {
  physics: [4.6, 1.5, 0.5],
  chemistry: [-4.5, 1.2, -4.08],
  biology: [4.7, 1.1, -4.06],
  workshop: [0, 1.05, -4.0],
};

// ------------------------------------------------------------------------------------------- wall graphics
function poster(draw: (c: CanvasRenderingContext2D) => void, w = 1024, h = 768) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d")!;
  x.fillStyle = "#fbfaf6";
  x.fillRect(0, 0, w, h);
  draw(x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false; // glTF UV convention
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 });
}
function title(x: CanvasRenderingContext2D, text: string, colour: string) {
  x.fillStyle = colour;
  x.fillRect(0, 0, 1024, 110);
  x.fillStyle = "#fff";
  x.font = "bold 58px system-ui";
  x.fillText(text, 40, 76);
  x.fillStyle = "#1f2937";
  x.font = "38px system-ui";
}
const lines = (x: CanvasRenderingContext2D, ls: string[], y0 = 190, dy = 66) => ls.forEach((l, i) => x.fillText(l, 50, y0 + i * dy));

let walls: Record<string, THREE.Material> | null = null;
function wallMaterials() {
  return (walls ??= {
    cell_label: cellLabelMaterial(),
    whiteboard: poster((x) => {
      x.fillStyle = "#ffffff";
      x.fillRect(0, 0, 1024, 768);
      x.strokeStyle = x.fillStyle = "#1d4ed8";
      x.lineWidth = 5;
      x.font = "bold 52px 'Segoe Print', cursive";
      x.fillText("A circuit needs a complete path", 60, 100);
      x.strokeRect(150, 220, 520, 330);
      x.clearRect(350, 200, 80, 40);
      x.fillStyle = "#fff";
      x.fillRect(350, 200, 80, 40);
      x.fillRect(640, 340, 60, 90);
      x.fillRect(350, 530, 120, 40);
      x.beginPath(); // cell
      x.moveTo(372, 190);
      x.lineTo(372, 250);
      x.moveTo(402, 205);
      x.lineTo(402, 235);
      x.moveTo(430, 220);
      x.lineTo(402, 220);
      x.moveTo(350, 220);
      x.lineTo(372, 220);
      x.stroke();
      x.beginPath(); // lamp
      x.arc(670, 385, 42, 0, 7);
      x.moveTo(641, 356);
      x.lineTo(699, 414);
      x.moveTo(699, 356);
      x.lineTo(641, 414);
      x.stroke();
      x.beginPath(); // open switch
      x.moveTo(350, 550);
      x.lineTo(455, 500);
      x.stroke();
      x.fillStyle = "#b91c1c";
      x.font = "40px 'Segoe Print', cursive";
      x.fillText("predict", 780, 260);
      x.fillText("test", 780, 340);
      x.fillText("explain", 780, 420);
    }),
    poster_1: poster((x) => {
      title(x, "States of matter", "#0f766e");
      [0, 1, 2].forEach((k) => {
        x.strokeStyle = "#334155";
        x.lineWidth = 6;
        x.strokeRect(50 + k * 325, 190, 270, 300);
        x.fillStyle = ["#2563eb", "#0891b2", "#ea580c"][k];
        for (let i = 0; i < [36, 30, 10][k]; i++) {
          const px = k === 0 ? 90 + (i % 6) * 38 : k === 1 ? 85 + k * 325 + ((i * 53) % 200) : 85 + k * 325 + ((i * 83) % 200);
          const py = k === 0 ? 270 + Math.floor(i / 6) * 38 : k === 1 ? 330 + ((i * 37) % 130) : 220 + ((i * 71) % 240);
          x.beginPath();
          x.arc(px, py, 15, 0, 7);
          x.fill();
        }
        x.fillStyle = "#1f2937";
        x.fillText(["Solid: vibrate", "Liquid: slide", "Gas: move freely"][k], 50 + k * 325, 560);
      });
      x.fillText("Heating makes particles move faster.", 50, 670);
    }),
    poster_2: poster((x) => {
      title(x, "The pendulum", "#1d4ed8");
      x.strokeStyle = "#334155";
      x.lineWidth = 6;
      x.beginPath();
      x.moveTo(250, 180);
      x.lineTo(430, 560);
      x.moveTo(250, 180);
      x.setLineDash([14, 12]);
      x.lineTo(250, 590);
      x.stroke();
      x.setLineDash([]);
      x.beginPath();
      x.arc(440, 580, 40, 0, 7);
      x.fill();
      x.fillText("length L", 360, 360);
      x.fillText("One swing: there and back.", 540, 300);
      x.fillText("Change one thing at a time.", 540, 380);
    }),
    poster_3: poster((x) => {
      title(x, "Laboratory safety", "#b91c1c");
      lines(x, ["1. Low-voltage cells only. Never use mains electricity.", "2. Open the switch before you change a wire.", "3. Wires or parts getting hot? Disconnect the cell.", "4. Walk, do not run. Keep benches clear.", "5. Tell your teacher about anything broken.", "6. Wash your hands after practical work."]);
    }),
  });
}

// ------------------------------------------------------------------------------------------- pieces
const BODY: Record<ComponentKind, () => JSX.Element> = { battery: BatteryBody, switch: SwitchBody, bulb: BulbBody };

/** A component on the shelf, in the hand, or ghosted on the bench where it will be placed. */
function KitPiece({ kind }: { kind: ComponentKind }) {
  const state = useLab((s) => s.kit[kind]);
  const Body = BODY[kind];
  const hand = useRef<THREE.Group>(null);
  const { camera } = useThree();
  useFrame(() => {
    if (!hand.current) return;
    hand.current.position.set(0.2, -0.24, -0.55).applyQuaternion(camera.quaternion).add(camera.position);
    hand.current.quaternion.copy(camera.quaternion);
    hand.current.rotateX(0.25);
  });
  if (state === "available")
    return (
      <group position={SHELF_POS[kind]} rotation={[0, Math.PI / 2, 0]}>
        <Body />
      </group>
    );
  if (state === "held")
    return (
      <>
        <group ref={hand} scale={0.75}>
          <Body />
        </group>
        <Ghost at={COMPONENT_POSITIONS[kind]} />
      </>
    );
  return kind === "battery" ? <Battery /> : kind === "switch" ? <Switch /> : <Bulb />;
}

function Ghost({ at }: { at: V3 }) {
  const m = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (m.current) (m.current.material as THREE.MeshBasicMaterial).opacity = 0.35 + Math.sin(clock.elapsedTime * 4) * 0.12;
  });
  return (
    <mesh ref={m} position={[at[0], at[1] + 0.006, at[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.1, 0.15, 48]} />
      <meshBasicMaterial color="#ffd27a" transparent opacity={0.4} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Pendulum() {
  const length = useLab((s) => s.length);
  const mass = useLab((s) => s.mass);
  const arm = useRef<THREE.Group>(null);
  const st = useRef<[number, number]>([RELEASE, 0]);
  const acc = useRef(0);
  useEffect(() => {
    st.current = [RELEASE, 0]; // released again from the same angle after each change
  }, [length, mass]);
  useFrame((_, dt) => {
    acc.current += Math.min(dt, 0.1);
    while (acc.current > 1 / 240) {
      st.current = pendulumStep(...st.current, length, 1 / 240);
      acc.current -= 1 / 240;
    }
    if (arm.current) arm.current.rotation.z = st.current[0];
  });
  const r = 0.028 + Math.cbrt(mass) * 0.05;
  return (
    <group ref={arm} position={[4.6, 2.08, 0.45]}>
      <mesh position={[0, -length / 2, 0]}>
        <cylinderGeometry args={[0.0025, 0.0025, length, 6]} />
        <meshStandardMaterial color="#e5e7eb" />
      </mesh>
      <mesh position={[0, -length, 0]} castShadow>
        <sphereGeometry args={[r, 32, 24]} />
        <meshStandardMaterial color="#d2a24a" metalness={0.95} roughness={0.22} />
      </mesh>
    </group>
  );
}

const N = 64;
function ParticleChamber() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const sim = useMemo(() => {
    const lattice: THREE.Vector3[] = [];
    for (let i = 0; i < N; i++) lattice.push(new THREE.Vector3(((i % 4) - 1.5) * 0.052, 0.035 + Math.floor(i / 16) * 0.052, ((Math.floor(i / 4) % 4) - 1.5) * 0.052));
    let seed = 9;
    const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    return {
      lattice,
      pos: lattice.map((p) => p.clone()),
      vel: lattice.map(() => new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize()),
      m: new THREE.Matrix4(),
      c: new THREE.Color(),
    };
  }, []);
  useFrame(({ clock }, rawDt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const dt = Math.min(rawDt, 0.05);
    const T = useLab.getState().celsius;
    const phase = phaseAt(T);
    const v = particleSpeed(T);
    const calm = reducedMotion() ? 0.35 : 1;
    for (let i = 0; i < N; i++) {
      const p = sim.pos[i];
      const home = sim.lattice[i];
      if (phase === "solid") {
        const a = 0.006 * v * v;
        const t = clock.elapsedTime * 24 * calm;
        p.lerp(tmp.set(home.x + Math.sin(t + i * 1.7) * a, home.y + Math.sin(t * 1.1 + i * 2.3) * a, home.z + Math.cos(t * 0.9 + i) * a), 0.25);
      } else {
        const top = phase === "liquid" ? 0.2 : 0.4;
        const half = phase === "liquid" ? 0.17 : 0.2;
        const vel = sim.vel[i];
        const speed = (phase === "liquid" ? 0.13 : 0.5) * v * calm;
        p.addScaledVector(vel, speed * dt);
        if (phase === "liquid") {
          vel.applyAxisAngle(AXIS, Math.sin(clock.elapsedTime * 1.3 + i) * dt * 2.4);
          if (p.y > top) p.y = THREE.MathUtils.damp(p.y, top - 0.01, 4, dt);
          // neighbours slide past each other without overlapping much
          const q = sim.pos[(i * 7 + Math.floor(clock.elapsedTime * 9)) % N];
          if (q !== p && p.distanceTo(q) < 0.045) p.addScaledVector(tmp.copy(p).sub(q).normalize(), 0.004);
        }
        for (const [k, lo, hi] of [["x", -half, half], ["y", 0.02, top], ["z", -half + 0.02, half - 0.02]] as const) {
          if (p[k] < lo) {
            p[k] = lo;
            vel[k] = Math.abs(vel[k]);
          } else if (p[k] > hi && (k !== "y" || phase === "gas")) {
            p[k] = hi;
            vel[k] = -Math.abs(vel[k]);
          } else if (p[k] > hi) vel[k] = -Math.abs(vel[k]);
        }
      }
      mesh.setMatrixAt(i, sim.m.makeTranslation(p.x, p.y, p.z));
      mesh.setColorAt(i, sim.c.setHSL(0.6 - Math.max(0, Math.min(1, (T + 20) / 140)) * 0.55, 0.75, 0.55));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });
  return (
    <group position={[-4.5, 0.945, -4.08]}>
      <instancedMesh ref={ref} args={[undefined, undefined, N]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.022, 16, 12]} />
        <meshStandardMaterial roughness={0.35} />
      </instancedMesh>
      <mesh position={[0, 0.21, 0]}>
        <boxGeometry args={[0.46, 0.43, 0.44]} />
        <meshPhysicalMaterial color="#e4f3fa" transparent opacity={0.14} roughness={0.03} depthWrite={false} />
      </mesh>
      <lineSegments position={[0, 0.21, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(0.46, 0.43, 0.44)]} />
        <lineBasicMaterial color="#8fb4c6" />
      </lineSegments>
    </group>
  );
}
const tmp = new THREE.Vector3();
const AXIS = new THREE.Vector3(0.4, 0.8, 0.45).normalize();

function PlantCell() {
  const props = useWorldModel("lab_props", wallMaterials());
  const lifted = useLab((s) => s.lifted);
  const group = useRef<THREE.Group>(null);
  const parts = useMemo(() => CELL_PARTS.map((p) => ({ ...p, obj: props.node(p.node)!.clone(true) })), [props]);
  useFrame((_, dt) => {
    for (const p of parts) p.obj.position.y = THREE.MathUtils.damp(p.obj.position.y, lifted === p.id ? 0.3 : 0, 5, dt);
  });
  return (
    <group ref={group} position={[4.7, 1.08, -4.06]}>
      {parts.map((p) => (
        <primitive key={p.id} object={p.obj} />
      ))}
    </group>
  );
}

function Lights() {
  const q = QUALITY[useExploration((s) => s.quality)];
  return (
    <>
      <hemisphereLight args={["#f7fbff", "#b9bcc2", 1.25]} />
      <directionalLight
        position={[9, 7, -2]}
        intensity={1.9}
        color="#fff2dc"
        castShadow={q.shadows}
        shadow-mapSize={[q.shadowMap, q.shadowMap]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={26}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
      />
      {([[0, 0], [-4.5, -3.2], [4.5, -3.2], [4.5, 1.5]] as const).map(([x, z]) => (
        <pointLight key={`${x}${z}`} position={[x, 3.0, z]} intensity={5} distance={7} decay={1.8} color="#fff9ee" />
      ))}
    </>
  );
}

/** Bench close-up: the original constrained orbit camera, with the mouse free for clicking terminals. */
function BenchCamera() {
  const closeUp = useExploration((s) => s.closeUp);
  return closeUp ? <LabCamera /> : null;
}

export function LabScene({ children }: { children?: ReactNode }) {
  const room = useWorldModel("science_lab", wallMaterials());
  useCollision(room.collision);
  const wires = useExperimentStore((s) => s.wires);
  const mission = useExperimentStore((s) => s.missions.find((m) => m.id === s.missionId));
  const circuit = useExperimentStore((s) => s.circuit);
  const pending = useExperimentStore((s) => s.pendingTerminal);
  const solved = useExperimentStore((s) => s.experimentSolved);
  const held = useLab((s) => heldPart(s.kit));
  const mood = held ? "thinking" : mission ? missionGuidance(mission, circuit, pending, solved).companionMood : "idle";
  return (
    <>
      <Lights />
      <primitive object={room.scene} />
      {KIT.map((k) => (
        <KitPiece key={k} kind={k} />
      ))}
      {wires.map((w, i) => (
        <Wire key={w.id} wire={w} color={WIRE_COLORS[i % WIRE_COLORS.length]} />
      ))}
      <LabAssistant mood={mood} />
      <Pendulum />
      <ParticleChamber />
      <PlantCell />
      <BenchCamera />
      {children}
    </>
  );
}
