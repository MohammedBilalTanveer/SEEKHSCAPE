import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MATERIALS } from "../components/exploration/worldModel";
import offline from "../content/offline/lessons.json";
import { offlineElectricity, offlineGuide, offlineLesson } from "../features/tutor/offlineTutor";
import { DHOLAVIRA_WALK_SPOTS, DHOLAVIRA_WORLD, SANCHI_WALK_SPOTS, SANCHI_WORLD } from "../worlds/IndiaSiteWorlds";
import { GIZA_SPOTS, PYRAMID_SPOTS, PYRAMID_WORLD } from "../worlds/EgyptWorlds";
import { LAB } from "../worlds/LabWorld";
import { MOHENJO, MOHENJO_SPOTS } from "../worlds/MohenjoDaroWorld";
import { CELL_PARTS } from "../features/lab/simulations";

const dir = resolve(process.cwd(), "public/assets/models");
const gltf = (f: string) => {
  const b = readFileSync(resolve(dir, f));
  return { size: b.length, json: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString("utf8")) };
};
const lessons = offline.lessons as unknown as Record<string, { facts: { id: string }[]; missions: { id: string; required_visits: string[]; allowed_visits: string[] }[]; object_prompts: { object_id: string }[] }>;

describe("Blender assets", () => {
  it.each(readdirSync(dir))("%s is compressed, small enough for the web and uses known materials", (f) => {
    const { size, json } = gltf(f);
    expect(size).toBeLessThan(4_500_000);
    expect(json.extensionsUsed).toContain("KHR_draco_mesh_compression");
    for (const m of json.materials) if (m.name !== "collision") expect(MATERIALS, m.name).toHaveProperty(m.name);
  });
  it("every walkable model carries a collision proxy", () => {
    for (const f of ["mohenjo_daro", "dholavira", "sanchi", "giza", "pyramid_interior", "science_lab"]) expect(gltf(`${f}.glb`).json.nodes.some((n: { name: string }) => n.name.startsWith("Collision"))).toBe(true);
  });
  it("interactive parts keep their stable node names", () => {
    const names = (f: string) => gltf(f).json.nodes.map((n: { name: string }) => n.name);
    expect(names("lab_props.glb")).toEqual(expect.arrayContaining(["Battery", "SwitchBase", "SwitchBlade", "BulbBase", "BulbGlass", ...CELL_PARTS.map((p) => p.node)]));
    expect(names("mohenjo_daro.glb")).toEqual(expect.arrayContaining(["DrainCover_01", "DrainCover_02", "DrainCover_03", "DrainCover_04"]));
    expect(names("sanchi.glb")).toEqual(expect.arrayContaining(["Torana_south", "Torana_north", "Torana_east", "Torana_west"]));
  });
});

describe("walkable worlds and lessons agree", () => {
  const worlds = [
    { lesson: "history-india-indus", spots: MOHENJO_SPOTS, missions: ["indus_plan", "indus_water", "indus_evidence"] },
    { lesson: "history-india-dholavira", spots: DHOLAVIRA_WALK_SPOTS, missions: ["dholavira_water"] },
    { lesson: "history-india-sanchi", spots: SANCHI_WALK_SPOTS, missions: ["sanchi_phases"] },
    { lesson: "history-ancient-egypt", spots: GIZA_SPOTS, missions: ["egypt_giza"] },
    { lesson: "history-ancient-egypt", spots: PYRAMID_SPOTS, missions: ["egypt_interior", "egypt_materials"] },
  ];
  it.each(worlds)("$lesson $missions: every required visit can be made and every fact exists", ({ lesson, spots, missions }) => {
    const l = lessons[lesson];
    const ids = spots.map((s) => s.id);
    for (const id of missions) for (const v of l.missions.find((m) => m.id === id)!.required_visits) if (!v.includes(":")) expect(ids, v).toContain(v);
    const facts = l.facts.map((f) => f.id);
    for (const s of spots) for (const f of s.facts) expect(facts, `${s.id}: ${f}`).toContain(f);
  });
  it("the pyramid has no invented rooms: spots are documented places, and voids are not walkable", () => {
    expect(PYRAMID_SPOTS.map((s) => s.id).sort()).toEqual(["ante", "ascending", "descending", "entrance", "exit", "gallery", "kings", "plugs", "queens", "subterranean", "tunnel", "tunnel-exit"]);
    expect(gltf("pyramid_interior.glb").json.nodes.some((n: { name: string }) => /void|secret|hidden|nf/i.test(n.name))).toBe(false);
  });
  it("every world has a safe spawn, guided stops and a scale note", () => {
    for (const w of [MOHENJO, DHOLAVIRA_WORLD, SANCHI_WORLD, PYRAMID_WORLD, LAB]) {
      expect(w.spawn.pos).toHaveLength(3);
      expect(w.waypoints.length).toBeGreaterThanOrEqual(5);
      expect(w.scaleNote.length).toBeGreaterThan(20);
    }
  });
});

describe("offline tutor mirrors the server rubric", () => {
  const cases: [string, string | null, string, string][] = [
    ["geo_monsoon", null, "Moist south-west monsoon winds from the Arabian Sea are forced to rise over the Ghats, so the Deccan beyond is in a rain shadow.", "understood"],
    ["geo_monsoon", null, "The monsoon winds bring rain.", "developing"],
    ["geo_world", null, "Asia and Africa", "not_yet"],
    ["indus_water", "drain", "It carries waste water away and the cover lets people walk over it.", "understood"],
    ["egypt_interior", "gallery", "The walls step inward as they go up, that is corbelling.", "understood"],
    ["egypt_interior", "kings", "The walls step inward as they go up.", "not_yet"],
    ["lab_pendulum", null, "The heavier bob swings faster", "not_yet"],
  ];
  it.each(cases)("%s / %s", async (mission_id, object_id, student_text, want) => {
    const fb = await offlineGuide({ mission_id, object_id, student_text });
    expect(fb?.understanding).toBe(want);
    expect(fb?.sources.length).toBeGreaterThan(0);
  });
  it("misconceptions, unsupported questions and unknown lessons behave like the server", async () => {
    expect((await offlineGuide({ mission_id: "egypt_interior", student_text: "The queen was buried in the Queen's Chamber with treasure" }))?.misconception).toMatch(/queen_buried|treasure/);
    expect((await offlineGuide({ mission_id: "egypt_giza", student_text: "Why did people wear sandals?" }))?.message).toContain("won't guess");
    expect(await offlineLesson("nope")).toBeNull();
    expect((await offlineLesson("history-india-indus"))!.object_prompts!.length).toBeGreaterThan(5);
  });
  it("electricity: complete path plus switch is understood; used-up current is corrected", () => {
    const req = (student_explanation: string) => ({ mission_id: "electricity_01", student_explanation, experiment: { is_complete: true, switch_on: true, bulb_on: true, short_circuit: false, missing_connections: [] } });
    expect(offlineElectricity(req("There is a complete path and the switch opens it.")).understanding).toBe("understood");
    expect(offlineElectricity(req("The bulb uses up the current")).misconception).toBe("current_used_up");
  });
});
