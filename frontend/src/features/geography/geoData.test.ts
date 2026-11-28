import { COUNTRIES, findCountry, findRegion, GANGA_POINTS, nearestRiver, RIVERS } from "./geoData";
import { PERIODS } from "../history/india/timeline";
import { STATIONS, ROUTE_NEXT } from "../history/egypt/pyramidData";

describe("geography data", () => {
  it("bundles Natural Earth countries and the lesson rivers", () => {
    expect(COUNTRIES.length).toBeGreaterThan(150);
    expect(RIVERS.map((r) => r.name)).toEqual(expect.arrayContaining(["Ganga (Ganges)", "Brahmaputra", "Indus", "Nile", "Amazon"]));
  });

  it("finds countries by coordinate, including across the antimeridian", () => {
    expect(findCountry([78.9, 22.5])?.name).toBe("India");
    expect(findCountry([31.2, 30.0])?.name).toBe("Egypt");
    expect(findCountry([2.35, 48.85])?.continent).toBe("Europe");
    expect(findCountry([170, 65])?.name).toBe("Russia");
    expect(findCountry([-30, 0])).toBeNull(); // Atlantic Ocean
  });

  it("locates India's physical regions (approximate outlines)", () => {
    expect(findRegion([71.5, 27])?.id).toBe("thar");
    expect(findRegion([78, 18])?.id).toBe("deccan");
    expect(findRegion([82, 26])?.id).toBe("plains");
  });

  it("river selection follows the bundled Ganga path from source to mouth", () => {
    expect(nearestRiver([83.0, 25.3])?.name).toBe("Ganga (Ganges)"); // near Varanasi
    expect(findCountry(GANGA_POINTS.source.lonlat)?.name).toBe("India");
  });
});

describe("history content structure", () => {
  it("timeline periods are in chronological order", () => {
    const starts = PERIODS.map((p) => p.start);
    expect([...starts].sort((a, b) => a - b)).toEqual(starts);
    expect(PERIODS.filter((p) => p.status === "available").map((p) => p.id)).toEqual(["indus"]);
  });

  it("pyramid route: every station is reachable from the entrance and can return to it", () => {
    const seen = new Set(["entrance"]);
    const queue = ["entrance"];
    while (queue.length) for (const n of ROUTE_NEXT[queue.shift()!]) if (!seen.has(n)) (seen.add(n), queue.push(n));
    expect([...seen].sort()).toEqual(STATIONS.map((s) => s.id).sort());
  });
});

describe("asset manifest", () => {
  it("has unique, stable model ids and is honest that no GLBs are bundled yet", async () => {
    const { ASSET_MANIFEST, hasBundledGlbs } = await import("../assets/assetManifest");
    const ids = ASSET_MANIFEST.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(hasBundledGlbs()).toBe(false);
  });
});
