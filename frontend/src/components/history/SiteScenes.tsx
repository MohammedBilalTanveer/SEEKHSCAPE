/**
 * Dholavira and Sanchi: two separate, simplified site reconstructions with CC0 textures and HDRI light.
 * Shapes follow the relative layouts in the lessons' sources; heights and outlines are approximate.
 */
import { Html, OrbitControls } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { DHOLAVIRA, SANCHI, sanchiParts, SEASON_FILL, type DholaviraSeason, type Rect, type SanchiPhase } from "../../features/history/india/sites";
import { SceneLoader, SkyLighting, usePbr, WorldBox, type PbrId } from "../world/realism";
import { CameraRig, Hotspot, SceneCanvas } from "./EgyptScenes";

const centre = (r: Rect): [number, number] => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
const size = (r: Rect): [number, number] => [r[2] - r[0], r[3] - r[1]];

function Block({ args, position, tex, color = "#ffffff", tile = 3 }: { args: [number, number, number]; position: [number, number, number]; tex: PbrId; color?: string; tile?: number }) {
  const pbr = usePbr(tex);
  return (
    <mesh position={position} castShadow receiveShadow>
      <WorldBox args={args} tile={tile} />
      <meshStandardMaterial {...pbr} color={color} roughness={0.95} />
    </mesh>
  );
}

/** Perimeter wall around a rectangle. */
function Walls({ rect, height, thick = 4, tex, color }: { rect: Rect; height: number; thick?: number; tex: PbrId; color?: string }) {
  const [cx, cz] = centre(rect);
  const [w, d] = size(rect);
  return (
    <>
      <Block args={[w + thick, height, thick]} position={[cx, height / 2, rect[1]]} tex={tex} color={color} />
      <Block args={[w + thick, height, thick]} position={[cx, height / 2, rect[3]]} tex={tex} color={color} />
      <Block args={[thick, height, d]} position={[rect[0], height / 2, cz]} tex={tex} color={color} />
      <Block args={[thick, height, d]} position={[rect[2], height / 2, cz]} tex={tex} color={color} />
    </>
  );
}

function Water({ rect, y, opacity = 0.85 }: { rect: Rect; y: number; opacity?: number }) {
  const [cx, cz] = centre(rect);
  const [w, d] = size(rect);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, y, cz]}>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial color="#2f6f8f" roughness={0.1} metalness={0.1} transparent opacity={opacity} />
    </mesh>
  );
}

function Label({ position, text, tone = "dark" }: { position: [number, number, number]; text: string; tone?: "dark" | "violet" }) {
  return (
    <Html position={position} center zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <div className={`w-max max-w-[200px] rounded px-1.5 py-0.5 text-center text-[10px] ${tone === "violet" ? "bg-violet-900/85 text-violet-50" : "bg-ink-900/80 text-warm"}`}>{text}</div>
    </Html>
  );
}

// ================================================================== Dholavira
export const DHOLAVIRA_SPOTS: { id: string; label: string; at: [number, number, number]; facts: string[] }[] = [
  { id: "stream", label: "Seasonal stream (Mansar)", at: [0, 4, DHOLAVIRA.streams[0].z], facts: ["setting"] },
  { id: "dam", label: "Check dam", at: [DHOLAVIRA.dams[0].x, 8, DHOLAVIRA.streams[0].z], facts: ["dams"] },
  { id: "reservoir", label: "Eastern reservoir", at: [135, 4, 166], facts: ["reservoirs"] },
  { id: "castle", label: "Castle (citadel)", at: [20, 20, 197], facts: ["layout", "stone"] },
  { id: "bailey", label: "Bailey", at: [-112, 12, 197], facts: ["layout"] },
  { id: "ground", label: "Open ground", at: [0, 4, 114], facts: ["ground"] },
  { id: "middle-town", label: "Middle town", at: [0, 9, -50], facts: ["layout", "size"] },
  { id: "lower-town", label: "Lower town", at: [272, 7, 0], facts: ["layout"] },
  { id: "signboard", label: "'Signboard' find spot", at: [DHOLAVIRA.signboard.x, 18, DHOLAVIRA.signboard.z], facts: ["signboard"] },
];

function Stream({ z, flowing }: { z: number; flowing: boolean }) {
  const water = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (!water.current) return;
    const target = flowing ? 1 : 0.001;
    water.current.scale.z = THREE.MathUtils.damp(water.current.scale.z, target, 2, dt);
  });
  return (
    <group position={[0, 0, z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} receiveShadow>
        <planeGeometry args={[1400, 34]} />
        <meshStandardMaterial color="#b89b72" roughness={1} />
      </mesh>
      <mesh ref={water} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.4, 0]}>
        <planeGeometry args={[1400, 22]} />
        <meshStandardMaterial color="#3d7fa0" roughness={0.15} transparent opacity={0.9} />
      </mesh>
    </group>
  );
}

function DholaviraContent({ selected, visited, onSelect, season }: DholaviraProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  const ground = usePbr("aerial_sand", [30, 30]);
  const fill = SEASON_FILL[season];
  const spot = DHOLAVIRA_SPOTS.find((s) => s.id === selected);
  const eye = useMemo(() => (spot ? new THREE.Vector3(spot.at[0] + 160, 140, spot.at[2] + 200) : new THREE.Vector3(520, 520, 820)), [spot]);
  const target = useMemo(() => (spot ? new THREE.Vector3(spot.at[0], 0, spot.at[2]) : new THREE.Vector3(0, 0, 0)), [spot]);
  return (
    <>
      <SkyLighting intensity={0.8} />
      <directionalLight position={[500, 700, 300]} intensity={2.6} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-600} shadow-camera-right={600} shadow-camera-top={600} shadow-camera-bottom={-600} shadow-camera-far={2000} shadow-normalBias={2} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1800, 1800]} />
        <meshStandardMaterial {...ground} color="#f3e2c2" roughness={1} />
      </mesh>
      {DHOLAVIRA.streams.map((s) => (
        <Stream key={s.id} z={s.z} flowing={fill.streamFlowing} />
      ))}
      {DHOLAVIRA.streams.map((s) => (
        <Label key={`l-${s.id}`} position={[-520, 10, s.z]} text={s.label} />
      ))}
      {DHOLAVIRA.dams.map((d) => {
        const z = DHOLAVIRA.streams.find((s) => s.id === d.stream)!.z;
        return <Block key={d.stream} args={[8, 5, 40]} position={[d.x, 2, z]} tex="rustic_stone_wall" color="#d9c8ad" />;
      })}
      {/* Diversion channels from the dams towards the city (schematic) */}
      {DHOLAVIRA.dams.map((d) => {
        const z = DHOLAVIRA.streams.find((s) => s.id === d.stream)!.z;
        const len = Math.abs(z) - 175;
        return (
          <mesh key={`c-${d.stream}`} rotation={[-Math.PI / 2, 0, 0]} position={[d.x - 30, 0.15, Math.sign(z) * (175 + len / 2)]}>
            <planeGeometry args={[6, len]} />
            <meshStandardMaterial color={fill.streamFlowing ? "#3d7fa0" : "#a88c66"} />
          </mesh>
        );
      })}
      <Walls rect={DHOLAVIRA.cityWall} height={6} thick={8} tex="rustic_stone_wall" color="#e2d3bb" />
      {DHOLAVIRA.zones.map((zone) =>
        zone.height > 0 ? (
          <group key={zone.id}>
            <Walls rect={zone.rect} height={zone.height} thick={zone.id === "castle" ? 10 : 5} tex={zone.id === "castle" ? "sandstone_blocks_08" : "rustic_stone_wall"} color="#e8dcc6" />
            {zone.id !== "castle" &&
              Array.from({ length: 10 }, (_, i) => {
                const [w, d] = size(zone.rect);
                const x = zone.rect[0] + ((i % 5) + 0.5) * (w / 5);
                const z = zone.rect[1] + (Math.floor(i / 5) + 0.5) * (d / 2);
                return <Block key={i} args={[w / 7, 3.2, d / 4]} position={[x, 1.6, z]} tex="rustic_stone_wall" color="#d6c6ab" />;
              })}
            {zone.id === "castle" && <Block args={[size(zone.rect)[0] - 20, 6, size(zone.rect)[1] - 20]} position={[centre(zone.rect)[0], 3, centre(zone.rect)[1]]} tex="sandstone_blocks_08" color="#e8dcc6" />}
          </group>
        ) : (
          <mesh key={zone.id} rotation={[-Math.PI / 2, 0, 0]} position={[centre(zone.rect)[0], 0.12, centre(zone.rect)[1]]}>
            <planeGeometry args={size(zone.rect)} />
            <meshStandardMaterial color="#d9c49c" />
          </mesh>
        ),
      )}
      {DHOLAVIRA.reservoirs.map((r) => {
        const [cx, cz] = centre(r.rect);
        const [w, d] = size(r.rect);
        return (
          <group key={r.id}>
            {/* sunken stone-lined tank */}
            <Block args={[w + 4, 0.6, d + 4]} position={[cx, -r.depth, cz]} tex="rustic_stone_wall" color="#cbb995" />
            <Walls rect={[r.rect[0] - 2, r.rect[1] - 2, r.rect[2] + 2, r.rect[3] + 2]} height={1.2} thick={2} tex="rustic_stone_wall" color="#cbb995" />
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.05, cz]}>
              <planeGeometry args={[w, d]} />
              <meshStandardMaterial color="#5b4a34" />
            </mesh>
            <Water rect={r.rect} y={0.06 + 0.02 + fill.reservoir * 0.9} opacity={0.4 + fill.reservoir * 0.5} />
          </group>
        );
      })}
      <Label position={[0, 30, -330]} text="Walled city about 771 x 617 m (approximate). Stone construction." />
      {DHOLAVIRA_SPOTS.map((s) => (
        <Hotspot key={s.id} size={6} position={[s.at[0], s.at[1] + 14, s.at[2]]} label={s.label} active={selected === s.id} visited={visited.has(s.id)} onClick={() => onSelect(s.id)} />
      ))}
      <OrbitControls ref={controls} makeDefault enablePan maxPolarAngle={1.45} minDistance={40} maxDistance={1600} />
      <CameraRig eye={eye} target={target} controls={controls} />
    </>
  );
}

export interface DholaviraProps {
  selected: string | null;
  visited: Set<string>;
  onSelect: (id: string) => void;
  season: DholaviraSeason;
}

export function DholaviraScene(props: DholaviraProps) {
  return (
    <SceneCanvas background="#e9dcc4" fog={[1200, 2600]}>
      <Suspense fallback={<SceneLoader label="Loading Dholavira" />}>
        <DholaviraContent {...props} />
      </Suspense>
    </SceneCanvas>
  );
}

// ================================================================== Sanchi
export const SANCHI_SPOTS: { id: string; label: string; at: [number, number, number]; facts: string[] }[] = [
  { id: "anda", label: "Dome (anda)", at: [0, 17, 0], facts: ["dimensions", "parts"] },
  { id: "harmika", label: "Harmika and umbrellas", at: [0, 24, 0], facts: ["parts"] },
  { id: "medhi", label: "Terrace (medhi)", at: [-18, 5, 6], facts: ["parts"] },
  { id: "vedika", label: "Ground railing (vedika)", at: [-SANCHI.vedikaRadius, 3, -8], facts: ["parts", "shunga_phase"] },
  { id: "torana-south", label: "South gateway (torana)", at: [0, 11, SANCHI.vedikaRadius + 2], facts: ["toranas", "torana_height"] },
  { id: "pillar", label: "Ashokan pillar (stump)", at: [SANCHI.pillar.x, 3, SANCHI.pillar.z], facts: ["pillar", "inscriptions"] },
];

function Torana({ angle, stone }: { angle: number; stone: PbrId }) {
  const r = SANCHI.vedikaRadius + 2;
  const h = SANCHI.toranaHeight;
  return (
    <group position={[Math.sin(angle) * r, 0, Math.cos(angle) * r]} rotation={[0, angle, 0]}>
      {[-1.6, 1.6].map((x) => (
        <Block key={x} args={[0.7, h * 0.62, 0.7]} position={[x, (h * 0.62) / 2, 0]} tex={stone} color="#dcc7a6" tile={1.5} />
      ))}
      {[0.66, 0.79, 0.92].map((f) => (
        <Block key={f} args={[5.6, 0.55, 0.5]} position={[0, h * f, 0]} tex={stone} color="#d9c3a0" tile={1.5} />
      ))}
      {[-1.6, 1.6].map((x) => (
        <Block key={`u${x}`} args={[0.55, h * 0.36, 0.55]} position={[x, h * 0.62 + (h * 0.36) / 2, 0]} tex={stone} color="#dcc7a6" tile={1.5} />
      ))}
    </group>
  );
}

function SanchiContent({ selected, visited, onSelect, phase }: SanchiProps) {
  const controls = useRef<OrbitControlsImpl>(null);
  const parts = sanchiParts(phase);
  const ground = usePbr("aerial_sand", [12, 12]);
  const stone = usePbr("sandstone_cracks", [6, 3]);
  const brick = usePbr("red_bricks_04", [5, 2]);
  const spot = SANCHI_SPOTS.find((s) => s.id === selected);
  const eye = useMemo(() => (spot ? new THREE.Vector3(spot.at[0] + 26, spot.at[1] + 14, spot.at[2] + 36) : new THREE.Vector3(60, 45, 80)), [spot]);
  const target = useMemo(() => (spot ? new THREE.Vector3(...spot.at) : new THREE.Vector3(0, 8, 0)), [spot]);
  const R = SANCHI.dome.diameter / 2;
  const domeH = SANCHI.dome.height - SANCHI.medhiHeight;
  return (
    <>
      <SkyLighting intensity={0.8} />
      <directionalLight position={[60, 90, 50]} intensity={2.6} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-60} shadow-camera-right={60} shadow-camera-top={60} shadow-camera-bottom={-60} shadow-normalBias={0.5} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial {...ground} color="#d9d0b4" roughness={1} />
      </mesh>
      {parts.brickDomeVisible && (
        <group>
          <mesh position={[0, 0, 0]} scale={[1, SANCHI.ashokaDome.height / (SANCHI.ashokaDome.diameter / 2), 1]} castShadow receiveShadow>
            <sphereGeometry args={[SANCHI.ashokaDome.diameter / 2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial {...brick} color="#c98a66" roughness={0.95} />
          </mesh>
          {/* today's outline, for scale */}
          <mesh scale={[1, domeH / R, 1]} position={[0, SANCHI.medhiHeight, 0]}>
            <sphereGeometry args={[R, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshBasicMaterial color="#7c3aed" wireframe transparent opacity={0.25} />
          </mesh>
          <Label position={[0, 24, 0]} text="Violet outline: size of today's dome, for comparison" tone="violet" />
        </group>
      )}
      {parts.stoneDome && (
        <>
          {/* medhi: raised circular terrace (approximate height) */}
          <mesh position={[0, SANCHI.medhiHeight / 2, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[R + 2, R + 2.2, SANCHI.medhiHeight, 64]} />
            <meshStandardMaterial {...stone} color="#cfc6b4" roughness={0.95} />
          </mesh>
          <mesh position={[0, SANCHI.medhiHeight, 0]} scale={[1, domeH / R, 1]} castShadow receiveShadow>
            <sphereGeometry args={[R, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial {...stone} color="#d8d2c4" roughness={0.95} />
          </mesh>
          {/* double staircase on the south side (simplified) */}
          {[-1, 1].map((s) => (
            <Block key={s} args={[2, SANCHI.medhiHeight, 9]} position={[s * 4, SANCHI.medhiHeight / 2, R + 4]} tex="old_sandstone_02" color="#dccbaf" />
          ))}
        </>
      )}
      {parts.groundVedika &&
        Array.from({ length: 72 }, (_, i) => {
          const a = (i / 72) * Math.PI * 2;
          // leave openings at the four cardinal entrances
          const gap = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].some((c) => Math.abs(((a - c + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.07);
          return gap ? null : <Block key={i} args={[0.45, 3, 0.45]} position={[Math.sin(a) * SANCHI.vedikaRadius, 1.5, Math.cos(a) * SANCHI.vedikaRadius]} tex="old_sandstone_02" color="#c9c0ae" tile={1} />;
        })}
      {parts.groundVedika && (
        <mesh position={[0, 3.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[SANCHI.vedikaRadius - 0.3, SANCHI.vedikaRadius + 0.3, 96]} />
          <meshStandardMaterial {...stone} color="#d9c3a0" side={THREE.DoubleSide} />
        </mesh>
      )}
      {parts.harmika && (
        <group position={[0, parts.stoneDome ? SANCHI.dome.height : SANCHI.ashokaDome.height, 0]}>
          <Block args={[4, 1.6, 4]} position={[0, 0.8, 0]} tex="old_sandstone_02" color="#dccbaf" tile={1.5} />
          <mesh position={[0, 3.4, 0]}>
            <cylinderGeometry args={[0.15, 0.15, 5, 8]} />
            <meshStandardMaterial color="#b8a58a" />
          </mesh>
          {[2.6, 3.8, 5.0].map((y, i) => (
            <mesh key={y} position={[0, y, 0]} castShadow>
              <cylinderGeometry args={[1.8 - i * 0.4, 1.8 - i * 0.4, 0.25, 24]} />
              <meshStandardMaterial {...stone} color="#dccbaf" />
            </mesh>
          ))}
        </group>
      )}
      {parts.toranas && [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a) => <Torana key={a} angle={a} stone="sandstone_blocks_08" />)}
      {parts.toranas && <Label position={[0, SANCHI.toranaHeight + 3, SANCHI.vedikaRadius + 2]} text="South gateway: thought to be the oldest (c. 50 BCE - 0 CE). Carvings not reproduced." />}
      {parts.pillar && (
        <group position={[SANCHI.pillar.x, 0, SANCHI.pillar.z]}>
          <mesh position={[0, 1.4, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.5, 2.8, 20]} />
            <meshStandardMaterial {...stone} color="#cbb89a" roughness={0.6} />
          </mesh>
        </group>
      )}
      <Label position={[0, 0.5, 60]} text="South ↓ (towards the camera at start)" />
      {SANCHI_SPOTS.map((s) => {
        const hidden = (s.id === "torana-south" && !parts.toranas) || ((s.id === "medhi" || s.id === "vedika") && !parts.stoneDome);
        return hidden ? null : <Hotspot key={s.id} size={0.7} position={[s.at[0], s.at[1] + 3, s.at[2]]} label={s.label} active={selected === s.id} visited={visited.has(s.id)} onClick={() => onSelect(s.id)} />;
      })}
      <OrbitControls ref={controls} makeDefault enablePan maxPolarAngle={1.5} minDistance={8} maxDistance={220} />
      <CameraRig eye={eye} target={target} controls={controls} />
    </>
  );
}

export interface SanchiProps {
  selected: string | null;
  visited: Set<string>;
  onSelect: (id: string) => void;
  phase: SanchiPhase;
}

export function SanchiScene(props: SanchiProps) {
  return (
    <SceneCanvas background="#dfe7ee" fog={[200, 500]}>
      <Suspense fallback={<SceneLoader label="Loading Sanchi" />}>
        <SanchiContent {...props} />
      </Suspense>
    </SceneCanvas>
  );
}
