/**
 * Chirag's world presence: a small flying robot. It is the same companion as the voice dock (it only reads the
 * shared conversation and tour state; it has no conversation of its own).
 *  - follow / idle_hover: beside and slightly ahead of the learner, never in the centre of the view
 *  - lead_to_waypoint: a few metres ahead along the direction of the next stop
 *  - point_at_object / explain: hovers by the stop, faces the learner, a faint pointer line marks the feature
 *  - thinking / speaking / listening: antenna light colour (and a gentle pulse unless reduced motion is on)
 * Collision-aware: if a wall blocks the line from the learner's eyes to the chosen spot, the robot is pulled back
 * along that line until it is clear, so it does not sit inside walls in narrow passages.
 */
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { playerLive, reducedMotion, useExploration } from "../../features/exploration/explorationStore";
import { useTour } from "../../features/tours/tourStore";
import { useSpeechStore } from "../../features/voice/speech";
import { useVoice } from "../../features/voice/voiceSession";
import { useExploreWorld } from "./ExplorationCanvas";

const EYE = 1.55;
const tmp = { eye: new THREE.Vector3(), want: new THREE.Vector3(), dir: new THREE.Vector3(), look: new THREE.Vector3() };

export type FlyerState = "idle_hover" | "follow" | "lead_to_waypoint" | "explain" | "thinking" | "wait";

/** Pure placement rule (tested): where Chirag wants to be, before collision and smoothing. */
export function flyerGoal(
  player: { x: number; y: number; z: number; yaw: number },
  target: { pos: [number, number, number] } | null,
  phase: "guiding" | "explaining" | "free",
  tight: boolean,
): [number, number, number] {
  const fx = -Math.sin(player.yaw);
  const fz = -Math.cos(player.yaw);
  const rx = -fz;
  const rz = fx;
  const eyeY = player.y + EYE;
  if (target && phase === "guiding") {
    const dx = target.pos[0] - player.x;
    const dz = target.pos[2] - player.z;
    const d = Math.hypot(dx, dz) || 1;
    const lead = Math.min(tight ? 2.2 : 3.2, Math.max(1.2, d - 1));
    return [player.x + (dx / d) * lead + rx * (tight ? 0.32 : 0.5), eyeY + (tight ? 0.3 : 0.35), player.z + (dz / d) * lead + rz * (tight ? 0.32 : 0.5)];
  }
  if (target && phase === "explaining") {
    const dx = player.x - target.pos[0];
    const dz = player.z - target.pos[2];
    const d = Math.hypot(dx, dz) || 1;
    const back = Math.min(1.6, d * 0.5);
    return [target.pos[0] + (dx / d) * back + rx * 0.6, Math.max(eyeY, target.pos[1] + 1.6), target.pos[2] + (dz / d) * back + rz * 0.6];
  }
  // follow: front-right, out of the centre of the view (in narrow passages: small, high and to the side)
  return [player.x + fx * (tight ? 1.3 : 2.1) + rx * (tight ? 0.32 : 0.95), eyeY + (tight ? 0.3 : 0.25), player.z + fz * (tight ? 1.3 : 2.1) + rz * (tight ? 0.32 : 0.95)];
}

export function ChiragFlyer({ tight = false }: { tight?: boolean }) {
  const enabled = useExploration((s) => s.companion);
  const ctx = useExploreWorld();
  const group = useRef<THREE.Group>(null);
  const antenna = useRef<THREE.MeshStandardMaterial>(null);
  const eyes = useRef<THREE.MeshStandardMaterial>(null);
  const pointer = useRef<THREE.Mesh>(null);
  const placed = useRef(false);
  const mats = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: "#f4f6fb", roughness: 0.35, metalness: 0.1 }),
      visor: new THREE.MeshStandardMaterial({ color: "#0d1424", roughness: 0.2, metalness: 0.4 }),
      ring: new THREE.MeshStandardMaterial({ color: "#35c8e8", emissive: "#35c8e8", emissiveIntensity: 1.4 }),
      beam: new THREE.MeshBasicMaterial({ color: "#35c8e8", transparent: true, opacity: 0.35, depthWrite: false }),
    }),
    [],
  );

  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const tour = useTour.getState();
    const phase = tour.target && (tour.status === "explaining_stop" || tour.status === "waiting_for_answer") ? "explaining" : tour.target ? "guiding" : "free";
    const goal = flyerGoal(playerLive, tour.target, phase, tight);
    tmp.eye.set(playerLive.x, playerLive.y + EYE, playerLive.z);
    tmp.want.set(goal[0], goal[1], goal[2]);
    // collision: pull back towards the eye until the line is clear
    const world = ctx?.world;
    if (world) {
      for (const f of [1, 0.7, 0.45, 0.25]) {
        tmp.dir.copy(tmp.want).sub(tmp.eye).multiplyScalar(f).add(tmp.eye);
        if (world.clearLine(tmp.eye, tmp.dir, 0.25)) {
          tmp.want.copy(tmp.dir);
          break;
        }
        if (f === 0.25) tmp.want.copy(tmp.eye).add(new THREE.Vector3(0, 0.45, 0));
      }
    }
    const still = reducedMotion();
    if (!placed.current) {
      g.position.copy(tmp.want);
      placed.current = true;
    } else g.position.lerp(tmp.want, 1 - Math.exp(-dt * (phase === "guiding" ? 2.2 : 3)));
    if (!still) g.position.y += Math.sin(clock.elapsedTime * 2.2) * 0.0025;
    // face: the learner while explaining or idle, the destination while leading
    const t = tour.target;
    tmp.look.set(phase === "guiding" && t ? t.pos[0] : playerLive.x, g.position.y, phase === "guiding" && t ? t.pos[2] : playerLive.z);
    g.lookAt(tmp.look);
    // state light
    const voice = useVoice.getState();
    const speaking = useSpeechStore.getState().speaking;
    const colour = voice.phase === "thinking" ? "#ffc857" : voice.phase === "listening" ? "#fb7185" : speaking ? "#35c8e8" : "#7dd3fc";
    if (antenna.current) {
      antenna.current.emissive.set(colour);
      antenna.current.emissiveIntensity = still ? 1.5 : 1.2 + Math.sin(clock.elapsedTime * (speaking ? 9 : 3)) * 0.6;
    }
    if (eyes.current) eyes.current.emissiveIntensity = speaking && !still ? 1.4 + Math.abs(Math.sin(clock.elapsedTime * 10)) : 1.6;
    // pointer line to the feature being explained
    const p = pointer.current;
    if (p) {
      const show = phase === "explaining" && t !== null;
      p.visible = show;
      if (show && t) {
        const to = new THREE.Vector3(t.pos[0], t.pos[1] + 0.6, t.pos[2]);
        const len = Math.min(25, to.distanceTo(g.position));
        p.scale.set(1, len, 1);
        p.position.copy(g.position).lerp(to, (len / Math.max(len, to.distanceTo(g.position))) * 0.5);
        p.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(g.position).normalize());
      }
    }
  });

  if (!enabled) return null;
  return (
    <>
      <group ref={group} name="chirag-companion" scale={tight ? 0.5 : 0.85}>
        <mesh material={mats.body} castShadow>
          <sphereGeometry args={[0.2, 24, 16]} />
        </mesh>
        <mesh material={mats.visor} position={[0, 0.02, 0.135]} scale={[1, 0.6, 0.55]}>
          <sphereGeometry args={[0.15, 20, 12]} />
        </mesh>
        {[-0.055, 0.055].map((x) => (
          <mesh key={x} position={[x, 0.03, 0.2]}>
            <sphereGeometry args={[0.022, 10, 8]} />
            <meshStandardMaterial ref={x < 0 ? eyes : undefined} color="#35c8e8" emissive="#35c8e8" emissiveIntensity={1.6} />
          </mesh>
        ))}
        <mesh position={[0, 0.27, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.12, 6]} />
          <meshStandardMaterial color="#cbd5e1" />
        </mesh>
        <mesh position={[0, 0.34, 0]}>
          <sphereGeometry args={[0.03, 10, 8]} />
          <meshStandardMaterial ref={antenna} color="#ffffff" emissive="#7dd3fc" emissiveIntensity={1.5} />
        </mesh>
        <mesh material={mats.ring} position={[0, -0.21, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.1, 0.018, 8, 24]} />
        </mesh>
        <pointLight position={[0, -0.3, 0]} color="#35c8e8" intensity={0.6} distance={2.5} />
      </group>
      <mesh ref={pointer} material={mats.beam} visible={false}>
        <cylinderGeometry args={[0.015, 0.015, 1, 6]} />
      </mesh>
    </>
  );
}
