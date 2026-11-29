import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { crossSection, FIELD_STOPS, FIELD_TRIPS, fieldFrame, monsoonTransect, orographicRain, riverPaths } from "./field";
import type { Terrain } from "./terrain";

const load = (id: string): Terrain => {
  const base = resolve(process.cwd(), "public/assets/geography/terrain", id);
  const b = readFileSync(`${base}.bin`);
  return { meta: JSON.parse(readFileSync(`${base}.json`, "utf8")), heights: new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)) };
};

describe("field trips on real elevation data", () => {
  it("every stop has a terrain patch and every trip uses known stops", () => {
    const ids = FIELD_STOPS.map((s) => s.id);
    for (const s of FIELD_STOPS) expect(load(s.terrain).heights.length).toBe(257 * 257);
    for (const t of FIELD_TRIPS) for (const s of t.stops) expect(ids).toContain(s);
  });

  it("the Ganga stops descend from the source to the sea", () => {
    const mean = FIELD_TRIPS[0].stops.map((id) => {
      const h = load(FIELD_STOPS.find((s) => s.id === id)!.terrain).heights;
      return h.reduce((a, b) => a + b, 0) / h.length;
    });
    for (let i = 1; i < mean.length; i++) expect(mean[i]).toBeLessThan(mean[i - 1]);
    expect(mean[0]).toBeGreaterThan(4000);
    expect(mean[4]).toBeLessThan(20);
  });

  it("traced rivers are connected, never flow uphill and meet at Devprayag", () => {
    const stop = FIELD_STOPS.find((s) => s.id === "field:devprayag")!;
    const t = load(stop.terrain);
    const rivers = riverPaths(t, stop);
    const f = fieldFrame(t);
    for (const r of rivers) {
      expect(r.pts.length).toBeGreaterThan(20);
      for (let i = 1; i < r.pts.length; i++) {
        expect(r.pts[i].m).toBeLessThanOrEqual(r.pts[i - 1].m);
        expect(Math.hypot(r.pts[i].x - r.pts[i - 1].x, r.pts[i].z - r.pts[i - 1].z)).toBeLessThan(9);
      }
    }
    const [cx, cz] = f.toXZ(78.598, 30.146);
    for (const r of rivers) {
      const end = r.name === "Ganga" ? r.pts[0] : r.pts[r.pts.length - 1];
      expect(Math.hypot(end.x - cx, end.z - cz)).toBeLessThan(12);
    }
  });

  it("cross-sections report real metres", () => {
    const t = load("field-gaumukh");
    const p = crossSection(t, [-300, 0], [300, 0]);
    expect(p[p.length - 1].km).toBeCloseTo(6, 1);
    for (const q of p) expect(q.m).toBeGreaterThanOrEqual(3400);
  });

  it("rain falls mainly on rising ground and leaves a shadow behind the crest", () => {
    const r = orographicRain([0, 0, 100, 400, 800, 900, 700, 650, 650]);
    expect(Math.max(...r)).toBe(100);
    expect(r[4]).toBeGreaterThan(r[1]);
    expect(r[7]).toBeLessThan(r[4] / 5);
    const { gauges, crest, h } = monsoonTransect(load("field-ghats"));
    expect(h[crest]).toBeGreaterThan(Math.max(...h) * 0.8);
    expect(gauges.crest.index).toBe(100);
    expect(gauges.crest.index).toBeGreaterThan(gauges.coast.index);
    expect(gauges.lee.index).toBeLessThan(gauges.crest.index / 2);
    expect(gauges.coast.i).toBeLessThan(gauges.crest.i);
    expect(gauges.crest.i).toBeLessThan(gauges.lee.i);
  });
});
