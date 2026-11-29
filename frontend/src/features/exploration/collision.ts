/**
 * Character movement for every walkable world: a kinematic capsule against a static triangle BVH.
 * Deterministic and free of React, so it is unit-tested directly (exploration.test.ts).
 *
 * Per fixed sub-step:
 *  1. move horizontally, then push the capsule out of steep triangles (walls, furniture, steep slopes);
 *  2. cast up for headroom (low passages lower the player; spaces that are too low cannot be entered);
 *  3. cast down for ground (steps up to stepHeight, slopes up to maxSlopeDeg, no sliding on ramps);
 *  4. fall under gravity when there is no ground. Below killY the controller returns the player to safety.
 */
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";

export interface PlayerConfig {
  radius: number;
  /** Standing height and lowest crouched height (metres). */
  height: number;
  crouchHeight: number;
  stepHeight: number;
  maxSlopeDeg: number;
  walkSpeed: number;
  runSpeed: number;
  gravity: number;
  /** 0 disables jumping (the default: only used where the environment calls for it). */
  jumpSpeed: number;
}

export const DEFAULT_PLAYER: PlayerConfig = {
  radius: 0.28,
  height: 1.7,
  crouchHeight: 1.2,
  stepHeight: 0.38,
  maxSlopeDeg: 48,
  walkSpeed: 2.6,
  runSpeed: 5,
  gravity: 18,
  jumpSpeed: 0,
};

export interface PlayerState {
  /** Feet position. */
  pos: THREE.Vector3;
  vy: number;
  grounded: boolean;
  /** Current body height (lower in low passages). */
  bodyHeight: number;
}

export const makePlayer = (spawn: [number, number, number], cfg: PlayerConfig): PlayerState => ({
  pos: new THREE.Vector3(...spawn),
  vy: 0,
  grounded: false,
  bodyHeight: cfg.height,
});

const SUB_STEP = 1 / 120;
const ray = new THREE.Ray();
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const origin = new THREE.Vector3();
const seg = new THREE.Line3();
const box = new THREE.Box3();
const triPoint = new THREE.Vector3();
const segPoint = new THREE.Vector3();
const normal = new THREE.Vector3();
const prev = new THREE.Vector3();

export class CollisionWorld {
  readonly bvh: MeshBVH;
  readonly bounds: THREE.Box3;
  readonly killY: number;

  constructor(geometries: THREE.BufferGeometry[]) {
    const total = geometries.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count), 0);
    const out = new Float32Array(total * 3);
    let o = 0;
    for (const g of geometries) {
      const p = g.attributes.position;
      const n = g.index ? g.index.count : p.count;
      for (let i = 0; i < n; i++) {
        const v = g.index ? g.index.getX(i) : i;
        out[o++] = p.getX(v);
        out[o++] = p.getY(v);
        out[o++] = p.getZ(v);
      }
    }
    const merged = new THREE.BufferGeometry();
    merged.setAttribute("position", new THREE.BufferAttribute(out, 3));
    this.bvh = new MeshBVH(merged);
    merged.computeBoundingBox();
    this.bounds = merged.boundingBox!.clone();
    this.killY = this.bounds.min.y - 8;
  }

  /** Distance to the first surface along a ray, with how level that surface is, or null. */
  cast(from: THREE.Vector3, dir: THREE.Vector3, far: number): { distance: number; normalY: number } | null {
    ray.origin.copy(from);
    ray.direction.copy(dir);
    const hit = this.bvh.raycastFirst(ray, THREE.DoubleSide);
    if (!hit || hit.distance > far) return null;
    return { distance: hit.distance, normalY: Math.abs(hit.face?.normal.y ?? 1) };
  }

  /** True when nothing solid lies between two points (ignoring the last `slack` metres around the target). */
  clearLine(a: THREE.Vector3, b: THREE.Vector3, slack: number): boolean {
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len <= slack) return true;
    return this.cast(a, dir.divideScalar(len), len - slack) === null;
  }

  /** Height of the first surface at or below `fromY` under (x, z). */
  groundAt(x: number, z: number, fromY: number, far = 800): number | null {
    const hit = this.cast(origin.set(x, fromY, z), DOWN, far);
    return hit ? fromY - hit.distance : null;
  }

  pushOut(p: PlayerState, cfg: PlayerConfig) {
    const cos = Math.cos((cfg.maxSlopeDeg * Math.PI) / 180);
    const r = cfg.radius;
    for (let iter = 0; iter < 4; iter++) {
      const low = Math.min(cfg.stepHeight + r, p.bodyHeight - r);
      seg.start.set(p.pos.x, p.pos.y + low, p.pos.z);
      seg.end.set(p.pos.x, p.pos.y + Math.max(low + 0.01, p.bodyHeight - r), p.pos.z);
      box.makeEmpty();
      box.expandByPoint(seg.start);
      box.expandByPoint(seg.end);
      box.expandByScalar(r);
      let moved = false;
      this.bvh.shapecast({
        intersectsBounds: (b) => b.intersectsBox(box),
        intersectsTriangle: (tri) => {
          const d = tri.closestPointToSegment(seg, triPoint, segPoint);
          if (d >= r) return false;
          tri.getNormal(normal);
          if (Math.abs(normal.y) > cos) return false; // floors and ceilings are handled by the rays
          let dx = segPoint.x - triPoint.x;
          let dz = segPoint.z - triPoint.z;
          if (Math.hypot(dx, dz) < 1e-5) {
            dx = normal.x;
            dz = normal.z;
          }
          const len = Math.hypot(dx, dz) || 1;
          const sx = (dx / len) * (r - d);
          const sz = (dz / len) * (r - d);
          p.pos.x += sx;
          p.pos.z += sz;
          seg.start.x += sx;
          seg.end.x += sx;
          seg.start.z += sz;
          seg.end.z += sz;
          moved = true;
          return false;
        },
      });
      if (!moved) return;
    }
  }

  /** Clear height above the feet, optionally measured a little ahead of the player. */
  headroom(p: PlayerState, cfg: PlayerConfig, dx = 0, dz = 0): number {
    const base = cfg.stepHeight + 0.05;
    const hit = this.cast(origin.set(p.pos.x + dx, p.pos.y + base, p.pos.z + dz), UP, cfg.height + 0.5);
    return hit ? base + hit.distance : Infinity;
  }

  private ground(p: PlayerState, cfg: PlayerConfig): { y: number; steep: boolean } | null {
    const from = p.pos.y + cfg.stepHeight + 0.02;
    const k = cfg.radius * 0.6;
    const cos = Math.cos((cfg.maxSlopeDeg * Math.PI) / 180);
    let best: { y: number; steep: boolean } | null = null;
    for (const [ox, oz] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]]) {
      const hit = this.cast(origin.set(p.pos.x + ox, from, p.pos.z + oz), DOWN, cfg.stepHeight + 800);
      if (!hit) continue;
      // Too steep to stand on: only counts directly below, so nobody climbs it with the outer rays.
      const steep = hit.normalY < cos;
      if (steep && (ox || oz)) continue;
      const y = from - hit.distance;
      if (best === null || y > best.y) best = { y, steep };
    }
    return best;
  }

  /** Advance the player. `wish` is the desired horizontal velocity in m/s (world space). */
  step(p: PlayerState, wish: { x: number; z: number }, dt: number, cfg: PlayerConfig, jump = false): void {
    let left = Math.min(dt, 0.1); // after a long stall, never tunnel through walls
    const speed = Math.hypot(wish.x, wish.z);
    while (left > 1e-6) {
      const h = Math.min(SUB_STEP, left);
      left -= h;
      prev.copy(p.pos);
      // Never advance more than half a radius at a time, however fast the world lets the player move.
      // Duck before reaching a low doorway or passage, so its lintel does not stop the player like a wall.
      if (speed > 0.01) {
        let ahead = Infinity;
        for (const d of [cfg.radius * 0.6, cfg.radius + 0.06, cfg.radius + 0.25]) ahead = Math.min(ahead, this.headroom(p, cfg, (wish.x * d) / speed, (wish.z * d) / speed));
        if (ahead >= cfg.crouchHeight) p.bodyHeight = Math.min(p.bodyHeight, Math.max(cfg.crouchHeight, ahead - 0.04));
      }
      const parts = Math.max(1, Math.ceil((speed * h) / (cfg.radius * 0.5)));
      for (let i = 0; i < parts; i++) {
        p.pos.x += (wish.x * h) / parts;
        p.pos.z += (wish.z * h) / parts;
        this.pushOut(p, cfg);
      }
      let room = this.headroom(p, cfg);
      if (room < cfg.crouchHeight) {
        p.pos.x = prev.x;
        p.pos.z = prev.z;
        room = this.headroom(p, cfg);
      }
      const target = Math.max(cfg.crouchHeight, Math.min(cfg.height, room - 0.04));
      p.bodyHeight = target < p.bodyHeight ? target : Math.min(target, p.bodyHeight + (speed > 0.01 ? 0.6 : 2.2) * h);

      let under = this.ground(p, cfg);
      // Too steep to walk up: stay where we were.
      if (under?.steep && under.y > p.pos.y + 0.002) {
        p.pos.x = prev.x;
        p.pos.z = prev.z;
        under = this.ground(p, cfg);
      }
      const g = under ? under.y : null;
      if (jump && p.grounded && cfg.jumpSpeed > 0) {
        p.vy = cfg.jumpSpeed;
        p.grounded = false;
      }
      const snap = p.grounded ? cfg.stepHeight : 0.02;
      if (g !== null && p.vy <= 0 && p.pos.y - g <= snap) {
        // glide up and down steps instead of popping
        const dy = g - p.pos.y;
        const rate = Math.max(4, speed * 1.8) * h;
        p.pos.y = Math.abs(dy) <= rate ? g : p.pos.y + Math.sign(dy) * rate;
        p.vy = 0;
        p.grounded = true;
      } else {
        p.grounded = false;
        p.vy = Math.max(-40, p.vy - cfg.gravity * h);
        const next = p.pos.y + p.vy * h;
        if (g !== null && next <= g) {
          p.pos.y = g;
          p.vy = 0;
          p.grounded = true;
        } else p.pos.y = next;
      }
    }
  }
}
