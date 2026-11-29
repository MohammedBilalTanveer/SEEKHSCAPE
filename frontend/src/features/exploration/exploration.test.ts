import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CollisionWorld, DEFAULT_PLAYER, makePlayer, type PlayerState } from "./collision";
import { pickFocus, radToHeading, yawToRad, type WorldInteractable } from "./types";

const boxAt = (x: number, y: number, z: number, w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const floor = () => boxAt(0, -0.5, 0, 40, 1, 40);
const run = (w: CollisionWorld, p: PlayerState, wish: { x: number; z: number }, seconds: number, dt = 1 / 60, cfg = DEFAULT_PLAYER) => {
  for (let t = 0; t < seconds; t += dt) w.step(p, wish, dt, cfg);
};

describe("player collision", () => {
  it("lands on the floor and never falls through it", () => {
    const w = new CollisionWorld([floor()]);
    const p = makePlayer([0, 3, 0], DEFAULT_PLAYER);
    run(w, p, { x: 0, z: 0 }, 3);
    expect(p.grounded).toBe(true);
    expect(p.pos.y).toBeCloseTo(0, 2);
  });

  it("is blocked by walls at any frame rate and speed", () => {
    for (const dt of [1 / 144, 1 / 60, 1 / 20, 0.5]) {
      for (const v of [2.6, 5, 30]) {
        const w = new CollisionWorld([floor(), boxAt(5, 1.5, 0, 0.3, 3, 40)]);
        const p = makePlayer([0, 0, 0], DEFAULT_PLAYER);
        run(w, p, { x: v, z: 0 }, 6, dt);
        expect(p.pos.x).toBeLessThan(5 - 0.15 - DEFAULT_PLAYER.radius + 0.03);
        expect(p.pos.y).toBeCloseTo(0, 1);
      }
    }
  });

  it("covers the same ground whatever the frame rate", () => {
    const at = (dt: number) => {
      const w = new CollisionWorld([floor()]);
      const p = makePlayer([0, 0, 0], DEFAULT_PLAYER);
      for (let i = 0; i < Math.round(2 / dt); i++) w.step(p, { x: 2, z: 0 }, dt, DEFAULT_PLAYER);
      return p.pos.x;
    };
    expect(at(1 / 30)).toBeCloseTo(at(1 / 120), 2);
    expect(at(1 / 60)).toBeCloseTo(4, 1);
  });

  it("slides along walls instead of sticking", () => {
    const w = new CollisionWorld([floor(), boxAt(5, 1.5, 0, 0.3, 3, 40)]);
    const p = makePlayer([4, 0, 0], DEFAULT_PLAYER);
    run(w, p, { x: 2, z: 2 }, 3);
    expect(p.pos.z).toBeGreaterThan(5);
  });

  it("climbs low steps but not tall ones", () => {
    const low = new CollisionWorld([floor(), boxAt(5, 0.15, 0, 4, 0.3, 40)]);
    const a = makePlayer([0, 0, 0], DEFAULT_PLAYER);
    run(low, a, { x: 2, z: 0 }, 2.5);
    expect(a.pos.y).toBeCloseTo(0.3, 1);
    const tall = new CollisionWorld([floor(), boxAt(5, 0.5, 0, 4, 1, 40)]);
    const b = makePlayer([0, 0, 0], DEFAULT_PLAYER);
    run(tall, b, { x: 2, z: 0 }, 4);
    expect(b.pos.y).toBeCloseTo(0, 1);
    expect(b.pos.x).toBeLessThan(3);
  });

  it("walks up a 26.5 degree passage, stands still on it, and refuses a 60 degree slope", () => {
    const ramp = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      return new THREE.BoxGeometry(30, 0.5, 6).translate(15, -0.25, 0).rotateZ(a);
    };
    const w = new CollisionWorld([floor(), ramp(26.5)]);
    const p = makePlayer([-3, 0, 0], DEFAULT_PLAYER);
    run(w, p, { x: 2.6, z: 0 }, 5);
    expect(p.pos.y).toBeGreaterThan(3);
    const { x, y } = p.pos;
    run(w, p, { x: 0, z: 0 }, 2);
    expect(p.pos.x).toBeCloseTo(x, 3);
    expect(Math.abs(p.pos.y - y)).toBeLessThan(0.1);
    const s = new CollisionWorld([floor(), ramp(60)]);
    const q = makePlayer([-3, 0, 0], DEFAULT_PLAYER);
    run(s, q, { x: 2.6, z: 0 }, 5);
    expect(q.pos.y).toBeLessThan(0.8);
  });

  it("lowers the player in low passages and blocks passages that are too low", () => {
    const tunnel = (h: number) => new CollisionWorld([floor(), boxAt(5, h + 0.5, 0, 4, 1, 40)]);
    const p = makePlayer([0, 0, 0], DEFAULT_PLAYER);
    run(tunnel(1.4), p, { x: 2, z: 0 }, 2.5);
    expect(p.pos.x).toBeGreaterThan(4);
    expect(p.bodyHeight).toBeLessThan(1.4);
    const q = makePlayer([0, 0, 0], DEFAULT_PLAYER);
    run(tunnel(0.9), q, { x: 2, z: 0 }, 2.5);
    expect(q.pos.x).toBeLessThan(3.1);
  });

  it("falls off edges and reports a kill height for recovery", () => {
    const w = new CollisionWorld([floor()]);
    const p = makePlayer([19, 0, 0], DEFAULT_PLAYER);
    run(w, p, { x: 5, z: 0 }, 4);
    expect(p.pos.y).toBeLessThan(w.killY);
  });
});

describe("interaction focus", () => {
  const item = (id: string, pos: [number, number, number], range = 3): WorldInteractable => ({ id, title: id, type: "inspect", prompt: id, pos, range, onInteract: () => undefined });
  const eye = { x: 0, y: 1.6, z: 0 };
  const north = { x: 0, y: 0, z: -1 };
  it("prompts only for a near object in front of the player", () => {
    const list = [item("front", [0, 1.4, -2]), item("behind", [0, 1.4, 2]), item("far", [0, 1.4, -9])];
    expect(pickFocus(list, eye, north)?.id).toBe("front");
    expect(pickFocus([list[1]], eye, north)).toBeNull();
    expect(pickFocus([list[2]], eye, north)).toBeNull();
  });
  it("respects walls and disabled objects", () => {
    const a = item("a", [0, 1.4, -2]);
    expect(pickFocus([a], eye, north, () => false)).toBeNull();
    expect(pickFocus([{ ...a, disabled: true }], eye, north)).toBeNull();
  });
  it("headings: 0 is north, 90 is east", () => {
    expect(Math.round(radToHeading(yawToRad(90)))).toBe(90);
    const f = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(0, yawToRad(90), 0));
    expect(f.x).toBeCloseTo(1);
  });
});
