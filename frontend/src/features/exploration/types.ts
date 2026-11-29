/** Shared definitions for every walkable world. Each world supplies data; the engine never knows the subject. */
import type { PlayerConfig } from "./collision";

export type V3 = [number, number, number];

export type InteractionType = "inspect" | "pickup" | "activate" | "measure" | "reveal" | "enter";

export interface WorldInteractable {
  id: string;
  title: string;
  type: InteractionType;
  /** Prompt phrase shown as "E - <prompt>". */
  prompt: string;
  pos: V3;
  /** How close the player must be (metres). */
  range: number;
  onInteract: () => void;
  /** Hide the prompt (for example after an object was picked up). */
  disabled?: boolean;
  /** Skip the line-of-sight test (objects inside their own collision box). */
  through?: boolean;
}

export interface Waypoint {
  id: string;
  label: string;
  pos: V3;
  /** Heading in degrees: 0 looks north (-z), 90 looks east (+x). */
  yaw: number;
  /** Optional downward (negative) or upward tilt in radians. */
  pitch?: number;
}

export interface WorldDef {
  id: string;
  subject: "science" | "history" | "geography";
  title: string;
  /** Spoken and shown on entry. */
  intro: string;
  spawn: { pos: V3; yaw: number };
  player?: Partial<PlayerConfig>;
  waypoints: Waypoint[];
  /** Third-person view is offered only where there is room for it. */
  thirdPerson?: boolean;
  /** Scale note shown in the pause menu. */
  scaleNote: string;
}

export const yawToRad = (deg: number) => (-deg * Math.PI) / 180;
export const radToHeading = (rad: number) => ((((-rad * 180) / Math.PI) % 360) + 360) % 360;

/** Pure focus test: the best interactable in range and roughly in front of the player. */
export function pickFocus(
  list: WorldInteractable[],
  eye: { x: number; y: number; z: number },
  fwd: { x: number; y: number; z: number },
  visible: (it: WorldInteractable) => boolean = () => true,
): WorldInteractable | null {
  let best: { it: WorldInteractable; score: number } | null = null;
  for (const it of list) {
    if (it.disabled) continue;
    const dx = it.pos[0] - eye.x;
    const dy = it.pos[1] - eye.y;
    const dz = it.pos[2] - eye.z;
    const d = Math.hypot(dx, dy, dz);
    if (d > it.range) continue;
    const cos = d < 1e-3 ? 1 : (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d;
    // generous cone when close: no pixel hunting
    const need = d < 1.2 ? 0.1 : d < 4 ? 0.62 : 0.8;
    if (cos < need) continue;
    const score = Math.acos(Math.min(1, cos)) * 2 + (d / it.range) * 0.25;
    if ((!best || score < best.score) && visible(it)) best = { it, score };
  }
  return best?.it ?? null;
}
