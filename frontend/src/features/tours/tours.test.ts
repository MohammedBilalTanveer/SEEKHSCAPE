import { describe, expect, it } from "vitest";
import { flyerGoal } from "../../components/exploration/ChiragFlyer";
import { stopScript } from "../../components/exploration/TourRunner";
import offline from "../../content/offline/lessons.json";
import { DHOLAVIRA_WORLD, SANCHI_WORLD } from "../../worlds/IndiaSiteWorlds";
import { GIZA_BASE, PYRAMID_WORLD } from "../../worlds/EgyptWorlds";
import { LAB } from "../../worlds/LabWorld";
import { MOHENJO } from "../../worlds/MohenjoDaroWorld";
import { CATALOG } from "../conversation/catalog";
import { FIELD_TRIPS } from "../geography/field";
import { TOURS } from "./tourCatalog";
import { useTour } from "./tourStore";

const WORLDS = Object.fromEntries([MOHENJO, DHOLAVIRA_WORLD, SANCHI_WORLD, GIZA_BASE, PYRAMID_WORLD, LAB].map((w) => [w.id, w]));
const LESSONS = (offline as unknown as { lessons: Record<string, { facts: { id: string; text: string }[] }> }).lessons;

describe("tour catalogue", () => {
  it("every stop is a real waypoint (or field-trip stop) and every fact exists in the tour's lesson", () => {
    for (const tour of TOURS) {
      const topic = CATALOG.topics.find((t) => t.id === tour.topicId);
      expect(topic?.tour_id, tour.id).toBe(tour.id);
      expect(topic?.world_id, tour.id).toBe(tour.worldId);
      if (tour.worldId.startsWith("field-")) {
        const trip = FIELD_TRIPS.find((t) => `field-${t.id}` === tour.worldId)!;
        for (const s of tour.stops) expect(trip.stops, `${tour.id}/${s.id}`).toContain(s.waypointId);
      } else {
        const ids = WORLDS[tour.worldId].waypoints.map((w) => w.id);
        for (const s of tour.stops) expect(ids, `${tour.id}/${s.id}`).toContain(s.waypointId);
      }
      const facts = new Set((tour.lessonId ? LESSONS[tour.lessonId].facts : []).map((f) => f.id));
      for (const s of tour.stops) for (const f of s.facts) expect(facts.has(f), `${tour.id}/${s.id}/${f}`).toBe(true);
    }
  });

  it("the Great Pyramid tour only visits mapped chambers (no detected voids are walkable stops)", () => {
    const pyramid = TOURS.find((t) => t.id === "great_pyramid_interior")!;
    expect(pyramid.stops.map((s) => s.waypointId)).toEqual(["entrance", "descending", "ascending", "gallery", "queens", "kings"]);
    expect(pyramid.stops.some((s) => /void|corridor/i.test(s.waypointId))).toBe(false);
    expect(pyramid.intro).toMatch(/voids found by scans are not/);
  });

  it("stop narration is lesson facts plus app-level lines only", () => {
    const tour = TOURS.find((t) => t.id === "mohenjo_daro_intro")!;
    const facts = Object.fromEntries(LESSONS[tour.lessonId!].facts.map((f) => [f.id, f.text]));
    const script = stopScript(tour, 1, facts);
    expect(script).toContain(facts.drains);
    expect(script).toContain("Press E to lift the drain covers");
    expect(script.endsWith("?")).toBe(true);
    const ganga = TOURS.find((x) => x.id === "ganga_journey")!;
    expect(stopScript(ganga, 1, {})).toMatch(/^Devprayag\. Two mountain rivers meet here/);
  });
});

describe("tour state machine", () => {
  it("runs, pauses, resumes, goes back and ends; reaching the end completes", () => {
    const t = useTour.getState();
    t.reset();
    t.request("sanchi_intro", "pillar");
    expect(useTour.getState()).toMatchObject({ status: "loading_world", requested: { tourId: "sanchi_intro", waypointId: "pillar" } });
    useTour.getState().begin("sanchi_intro");
    useTour.setState({ status: "waiting_for_answer" });
    useTour.getState().pause();
    expect(useTour.getState().status).toBe("paused");
    useTour.getState().resume();
    expect(useTour.getState().status).toBe("waiting_for_answer");
    for (let i = 0; i < 3; i++) useTour.getState().next();
    expect(useTour.getState().index).toBe(3);
    useTour.getState().previous();
    expect(useTour.getState().index).toBe(2);
    useTour.getState().next();
    useTour.getState().next();
    expect(useTour.getState().status).toBe("completed");
    useTour.getState().cancel();
    expect(useTour.getState()).toMatchObject({ status: "cancelled", tour: null, target: null });
  });

  it("ignores unknown tour ids", () => {
    useTour.getState().reset();
    useTour.getState().request("tour_of_atlantis");
    expect(useTour.getState().requested).toBeNull();
  });
});

describe("flying Chirag placement", () => {
  const player = { x: 0, y: 0, z: 0, yaw: 0 }; // looking north (-z)
  it("follows beside and ahead, out of the centre of view", () => {
    const [x, y, z] = flyerGoal(player, null, "free", false);
    expect(z).toBeLessThan(-1); // ahead
    expect(Math.abs(x)).toBeGreaterThan(0.5); // to the side, not blocking the centre
    expect(y).toBeGreaterThan(1.5); // around eye height
  });
  it("leads a few metres towards the next stop, and stays on the centre line in narrow passages", () => {
    const target = { pos: [20, 0, 0] as [number, number, number] };
    const [x] = flyerGoal(player, target, "guiding", false);
    expect(x).toBeGreaterThan(1);
    expect(x).toBeLessThan(4);
    const narrow = flyerGoal(player, null, "free", true);
    expect(Math.abs(narrow[0])).toBeLessThan(0.4); // passages are about a metre wide
    expect(narrow[1]).toBeGreaterThan(1.7); // above the line of sight
  });
  it("hovers by the feature it is explaining, between it and the learner", () => {
    const target = { pos: [10, 0, 0] as [number, number, number] };
    const [x] = flyerGoal({ ...player, x: 4 }, target, "explaining", false);
    expect(x).toBeGreaterThan(4);
    expect(x).toBeLessThan(10);
  });
});
