import { describe, expect, it } from "vitest";
import { distanceKm, elevationProfile, sampleElevation, type Terrain } from "../geography/terrain";
import { EGYPT_TIMELINE, gizaGround, PYRAMIDS, pyramidLook, SITE_MARKERS, toLocal, toLonLat } from "./egypt/giza";
import { openIntervals, ROOMS, ROUTE_NEXT, SEGMENTS, STATIONS } from "./egypt/pyramidData";
import { DHOLAVIRA, SANCHI_PHASES, sanchiParts, SEASON_FILL, SITE_TIMELINE, SITES } from "./india/sites";

/** Synthetic terrain covering the Giza bounds: a 40 m plateau with a 150 m "monument" spike at Khufu. */
function fakeGiza(): Terrain {
  const w = 60;
  const h = 50;
  const bounds = { west: 31.118, east: 31.148, south: 29.965, north: 29.988 };
  const heights = new Int16Array(w * h).fill(40);
  const [kLon, kLat] = PYRAMIDS[0].lonlat;
  const col = Math.floor(((kLon - bounds.west) / (bounds.east - bounds.west)) * w);
  const row = Math.floor(((bounds.north - kLat) / (bounds.north - bounds.south)) * h);
  heights[row * w + col] = 150;
  return { meta: { id: "giza", title: "test", bounds, width: w, height: h, min_m: 40, max_m: 150, grid_spacing_m_approx: 50, elevation_source: "", elevation_limitations: "", imagery_source: "", attribution: "" }, heights };
}

describe("Great Pyramid interior", () => {
  const uncertain = SEGMENTS.filter((s) => s.kind === "uncertain").map((s) => s.id);

  it("never makes detected-but-unentered spaces walkable", () => {
    expect(uncertain).toEqual(expect.arrayContaining(["big-void", "nf-corridor"]));
    for (const [from, to] of Object.entries(ROUTE_NEXT)) {
      expect(uncertain).not.toContain(from);
      for (const t of to) expect(uncertain).not.toContain(t);
    }
    for (const s of STATIONS) expect(uncertain).not.toContain(s.id);
  });

  it("only routes between real stations, and every station is reachable from the entrance", () => {
    const ids = new Set(STATIONS.map((s) => s.id));
    for (const [from, to] of Object.entries(ROUTE_NEXT)) {
      expect(ids.has(from)).toBe(true);
      for (const t of to) expect(ids.has(t)).toBe(true);
    }
    const seen = new Set(["entrance"]);
    const queue = ["entrance"];
    while (queue.length) for (const n of ROUTE_NEXT[queue.shift()!] ?? []) if (!seen.has(n)) (seen.add(n), queue.push(n));
    expect([...ids].every((i) => seen.has(i))).toBe(true);
  });

  it("cuts passages where they pass through an accessible chamber, so walls never block a room", () => {
    const ante = ROOMS.find((r) => r.id === "ante")!;
    const seg = SEGMENTS.find((s) => s.id === "ante-passage")!;
    const parts = openIntervals(seg.from, seg.to);
    expect(parts.length).toBeGreaterThanOrEqual(2);
    for (const [t0, t1] of parts)
      for (const t of [t0, (t0 + t1) / 2, t1]) {
        const x = seg.from[0] + (seg.to[0] - seg.from[0]) * t;
        expect(Math.abs(x - ante.center[0]) >= ante.size[0] / 2 - 0.06).toBe(true);
      }
    // a passage that crosses no room stays whole
    const desc = SEGMENTS.find((s) => s.id === "descending")!;
    expect(openIntervals(desc.from, desc.to)).toEqual([[0, 1]]);
  });
});

describe("Giza plateau", () => {
  it("round-trips coordinates and keeps the published layout (Khafre SW of Khufu, Menkaure furthest SW, Sphinx to the east)", () => {
    const [lon, lat] = toLonLat(...toLocal(31.13, 29.97));
    expect(lon).toBeCloseTo(31.13, 6);
    expect(lat).toBeCloseTo(29.97, 6);
    const at = (id: string) => SITE_MARKERS.find((m) => m.id === id)!.at;
    expect(at("great")).toEqual([0, -0]);
    const [kx, kz] = at("khafre");
    const [mx, mz] = at("menkaure");
    const [sx] = at("sphinx");
    expect(kx).toBeLessThan(0);
    expect(kz).toBeGreaterThan(0); // +z = south
    expect(mx).toBeLessThan(kx);
    expect(mz).toBeGreaterThan(kz);
    expect(sx).toBeGreaterThan(0);
    const khufuKhafre = Math.hypot(kx, kz);
    expect(khufuKhafre).toBeGreaterThan(420);
    expect(khufuKhafre).toBeLessThan(520);
  });

  it("never models a capstone and shows the documented surviving features only in today's view", () => {
    for (const p of PYRAMIDS) {
      const today = pyramidLook(p, "today");
      const ok = pyramidLook(p, "old-kingdom");
      expect(today.height).toBeLessThan(p.heightOriginal);
      expect(ok.height).toBe(p.heightOriginal);
      expect(ok.apexUnknown).toBe(true);
      expect(today.casingTopFraction).toBe(p.id === "khafre" ? 1 / 3 : 0);
    }
    const men = PYRAMIDS.find((p) => p.id === "menkaure")!;
    expect(pyramidLook(men, "today").graniteBand).toBeLessThan(pyramidLook(men, "old-kingdom").graniteBand);
  });

  it("levels pyramid footprints so the surface-model 'monument' is not doubled", () => {
    const t = fakeGiza();
    const [kLon, kLat] = PYRAMIDS[0].lonlat;
    expect(sampleElevation(t, kLon, kLat)).toBeGreaterThan(40); // raw grid has the spike
    const g = gizaGround(t);
    expect(g.elevation(0, 0)).toBe(40);
    expect(g.baseOf("great")).toBe(40);
    expect(g.elevation(1200, 0)).toBeCloseTo(40, 5);
  });

  it("keeps the Egypt timeline ordered and inside the Old Kingdom", () => {
    const ok = EGYPT_TIMELINE.find((t) => t.label === "Old Kingdom")!;
    const reigns = EGYPT_TIMELINE.filter((t) => t.label.endsWith("reign"));
    expect(reigns).toHaveLength(3);
    for (let i = 0; i < reigns.length; i++) {
      expect(reigns[i].from).toBeGreaterThanOrEqual(ok.from);
      expect(reigns[i].to).toBeLessThanOrEqual(ok.to);
      if (i > 0) expect(reigns[i].from).toBeGreaterThanOrEqual(reigns[i - 1].to);
    }
  });
});

describe("terrain sampling and profiles", () => {
  const t: Terrain = {
    meta: { id: "x", title: "x", bounds: { west: 0, east: 2, south: 0, north: 2 }, width: 2, height: 2, min_m: 0, max_m: 300, grid_spacing_m_approx: 1, elevation_source: "", elevation_limitations: "", imagery_source: "", attribution: "" },
    // row 0 = north
    heights: Int16Array.from([100, 300, 0, 200]),
  };
  it("returns metres at cell centres, interpolates between them and null outside the grid", () => {
    expect(sampleElevation(t, 0.5, 1.5)).toBe(100);
    expect(sampleElevation(t, 1.5, 0.5)).toBe(200);
    expect(sampleElevation(t, 1, 1)).toBe(150);
    expect(sampleElevation(t, 3, 1)).toBeNull();
  });
  it("measures profile distance in kilometres along the ground", () => {
    expect(distanceKm([80, 0], [80, 1])).toBeCloseTo(111.2, 0);
    const p = elevationProfile(t, [0.5, 0.5], [0.5, 1.5], 11);
    expect(p).toHaveLength(11);
    expect(p[0].km).toBe(0);
    expect(p[10].km).toBeCloseTo(111.2, 0);
    expect(p[0].m).toBe(0);
    expect(p[10].m).toBe(100);
  });
});

describe("India sites", () => {
  it("keeps Mohenjo-daro, Dholavira and Sanchi as separate sites with separate lessons", () => {
    expect(SITES.map((s) => s.id)).toEqual(["mohenjo-daro", "dholavira", "sanchi"]);
    expect(new Set(SITES.map((s) => s.lessonId)).size).toBe(3);
    expect(SITES.find((s) => s.id === "dholavira")!.material).toBe("stone");
    expect(SITES.find((s) => s.id === "mohenjo-daro")!.material).toBe("fired brick");
  });

  it("lays out Dholavira as the sources describe (castle south, bailey west of it, ground between castle and middle town, lower town east)", () => {
    const z = (id: string) => DHOLAVIRA.zones.find((x) => x.id === id)!.rect;
    const castle = z("castle");
    expect(z("bailey")[2]).toBeLessThanOrEqual(castle[0]);
    expect(z("ground")[3]).toBeLessThanOrEqual(castle[1]);
    expect(z("middle-town")[3]).toBeLessThanOrEqual(z("ground")[1]);
    expect(z("lower-town")[0]).toBeGreaterThanOrEqual(z("middle-town")[2]);
    const [mansar, manhar] = DHOLAVIRA.streams;
    expect(mansar.z).toBeLessThan(DHOLAVIRA.cityWall[1]); // north of the wall
    expect(manhar.z).toBeGreaterThan(DHOLAVIRA.cityWall[3]); // south of the wall
    expect(SEASON_FILL.monsoon.reservoir).toBeGreaterThan(SEASON_FILL.dry.reservoir);
  });

  it("adds Sanchi's parts phase by phase", () => {
    expect(SANCHI_PHASES.map((p) => p.id)).toEqual(["ashoka", "shunga", "satavahana"]);
    expect(sanchiParts("ashoka")).toMatchObject({ brickDomeVisible: true, stoneDome: false, toranas: false });
    expect(sanchiParts("shunga")).toMatchObject({ brickDomeVisible: false, stoneDome: true, groundVedika: true, toranas: false });
    expect(sanchiParts("satavahana")).toMatchObject({ stoneDome: true, toranas: true });
  });

  it("keeps the timeline tracks separate: Sanchi is about two millennia after the Harappan cities", () => {
    const harappanEnd = Math.max(...SITE_TIMELINE.filter((t) => t.site !== "sanchi").map((t) => t.to));
    const sanchi = SITE_TIMELINE.filter((t) => t.site === "sanchi");
    expect(Math.min(...sanchi.map((t) => t.from)) - harappanEnd).toBeGreaterThan(1500);
    for (let i = 1; i < sanchi.length; i++) expect(sanchi[i].from).toBeGreaterThanOrEqual(sanchi[i - 1].to);
    expect(SITE_TIMELINE.find((t) => t.site === "dholavira")!.debated).toBe(true);
  });
});
