/**
 * The real pages (without WebGL, as in jsdom): every catalogue control and value is run through the handlers the page
 * registers. A catalogue entry without real data, or a page that forgets a handler, fails here.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../../App";
import AncientEgyptPage from "../../pages/AncientEgyptPage";
import GeographyPage from "../../pages/GeographyPage";
import IndiaHistoryPage from "../../pages/IndiaHistoryPage";
import { useExperimentStore } from "../../store/experimentStore";
import { registry, type ActionResult } from "../conversation/worldActions";
import { playerLive, useExploration } from "../exploration/explorationStore";
import { useLab } from "../lab/labStore";
import { useVoice } from "../voice/voiceSession";
import { CONTROLS } from "./common";
import { geoControls } from "./geoActions";
import { createGeoStore } from "./stores";

const run = (id: string, value?: string | null, params: Record<string, string> = {}): ActionResult => {
  const fn = registry.world.controls?.[id];
  if (!fn) throw new Error(`no handler for ${id}`);
  let out: unknown;
  act(() => {
    out = fn(value, params);
  });
  return out as ActionResult;
};
const of = (world: string) => CONTROLS.filter((c) => c.world_id === world);
const registered = () => Object.keys(registry.world.controls ?? {}).sort();
const ids = (world: string) => of(world).map((c) => c.id).sort();
const limits = () => {
  const d = registry.world.describe!();
  expect(Object.keys(d).length).toBeGreaterThan(0);
  expect(Object.keys(d).length).toBeLessThanOrEqual(12);
  for (const v of Object.values(d)) expect(v.length).toBeLessThanOrEqual(200);
  return d;
};
/** Every value (and parameter value) of one control: completed, with a line that is not a promise. */
function everyValue(id: string) {
  const c = CONTROLS.find((k) => k.id === id)!;
  for (const v of c.values.length ? c.values : [null])
    for (const params of c.params.layer ? c.params.layer.map((layer) => ({ layer })) : [{}]) {
      const r = run(id, v, params as Record<string, string>);
      expect(r.status, `${id} ${v} ${JSON.stringify(params)}: ${r.say}`).toBe("completed");
      expect(r.say.length).toBeGreaterThan(3);
      expect(run(id, v, params as Record<string, string>).status).toBe("completed"); // repeating is safe
      limits();
    }
}

const open = (page: JSX.Element, url: string) => {
  window.history.replaceState(null, "", url);
  return render(
    <MemoryRouter initialEntries={[url]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      {page}
    </MemoryRouter>,
  );
};
const loaded = (world: string) => waitFor(() => expect(registered()).toEqual(ids(world)), { timeout: 8000 });
const lessonReady = () => waitFor(() => expect(useVoice.getState().session?.context.missionId).toBeTruthy(), { timeout: 8000 });

beforeEach(() => {
  // No server: the pages use their bundled lessons. Terrain grids come from public/.
  vi.stubGlobal("fetch", async (url: string) => {
    const file = join(process.cwd(), "public", String(url).split("?")[0]);
    if (!String(url).startsWith("/assets/") || !existsSync(file)) throw new TypeError("offline");
    const data = readFileSync(file);
    return { ok: true, status: 200, json: async () => JSON.parse(data.toString("utf8")), arrayBuffer: async () => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) };
  });
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  useExploration.setState({ worldId: null, waypoints: [], inspectingId: null, panel: "none", mode: "explore", teleport: null });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

const closes = () => {
  act(() => useExploration.getState().openPanel("mission"));
  let was: boolean | undefined;
  act(() => void (was = registry.world.closePanel!()));
  expect(was).toBe(true);
  act(() => void (was = registry.world.closePanel!()));
  expect(was).toBe(false);
};

describe("catalogue", () => {
  it("every control belongs to a world this file opens", () => {
    expect([...new Set(CONTROLS.map((c) => c.world_id))].sort()).toEqual(["dholavira", "egypt-nile", "field-monsoon", "geo-explorer", "giza", "mohenjo-daro", "pyramid-interior", "sanchi", "science-lab"]);
  });
});

describe("Indian history", () => {
  it.each(["mohenjo-daro", "dholavira", "sanchi"])("%s: every control and value", async (site) => {
    open(<IndiaHistoryPage />, `/history/india?site=${site}`);
    await loaded(site);
    await lessonReady();
    expect(registry.world.conversationWorld).toBe(site);
    const at = { ...playerLive };
    for (const c of of(site)) everyValue(c.id);
    expect({ ...playerLive }).toEqual(at);
    expect(useExploration.getState().teleport).toBeNull();
    closes();
  });
  it("opens the inspect panel of the registered object and explains the same object again", async () => {
    open(<IndiaHistoryPage />, "/history/india?site=mohenjo-daro");
    await lessonReady();
    const r = run("mohenjo.inspect", "bath");
    expect(r.say).toMatch(/^The Great Bath\. .{20,}/);
    expect(useExploration.getState()).toMatchObject({ inspectingId: "bath", panel: "inspector" });
    expect(registry.world.describe!().inspected).toBe("The Great Bath");
    const before = useVoice.getState().turns.length;
    act(() => registry.world.explainFocus!());
    expect(useVoice.getState().turns[before].text).toBe(r.say);
    act(() => registry.world.showHint!());
    expect(useExploration.getState().panel).toBe("mission");
    for (const bad of ["throne", "enter", "toString", ""]) expect(run("mohenjo.inspect", bad).status).not.toBe("completed");
  });
  it("speaks only through the result: an inspection by voice adds no second line", async () => {
    open(<IndiaHistoryPage />, "/history/india?site=mohenjo-daro");
    await lessonReady();
    const before = useVoice.getState().turns.length;
    run("mohenjo.inspect", "well");
    run("mohenjo.drain_covers", "lift");
    run("mohenjo.plan", "show");
    expect(useVoice.getState().turns.length).toBe(before);
  });
  it("describes the state that is really set", async () => {
    open(<IndiaHistoryPage />, "/history/india?site=mohenjo-daro");
    await loaded("mohenjo-daro");
    run("mohenjo.drain_covers", "lift");
    expect(limits().drain_covers).toBe("lifted");
    expect(run("mohenjo.drain_covers", "lift").say).toMatch(/already lifted/);
    run("mohenjo.drain_covers", "replace");
    expect(limits().drain_covers).toBe("in place");
    run("mohenjo.plan", "show");
    expect(limits().view).toMatch(/plan/);
    cleanup();
    open(<IndiaHistoryPage />, "/history/india?site=dholavira");
    await loaded("dholavira");
    run("dholavira.season", "monsoon");
    expect(limits().season).toBe("monsoon");
    cleanup();
    open(<IndiaHistoryPage />, "/history/india?site=sanchi");
    await loaded("sanchi");
    run("sanchi.phase", "ashoka");
    expect(limits().building_phase).toBe("ashoka");
  });
});

describe("ancient Egypt", () => {
  it("giza: every control and value, and entering changes the world", async () => {
    open(<AncientEgyptPage />, "/history/ancient-egypt");
    await lessonReady();
    expect(registered()).toEqual(ids("giza"));
    for (const c of of("giza")) if (c.id !== "giza.enter") everyValue(c.id);
    expect(run("giza.view", "old-kingdom").say).toMatch(/already/);
    expect(limits().time_view).toBe("old-kingdom");
    closes();
    expect(run("giza.enter").status).toBe("completed");
    expect(registered()).toEqual(ids("pyramid-interior"));
    expect(limits().place).toMatch(/inside/);
  });
  it("inside the pyramid: every control and value; voids are never walkable; leaving goes back", async () => {
    open(<AncientEgyptPage />, "/history/ancient-egypt?place=interior");
    await lessonReady();
    await loaded("pyramid-interior");
    for (const c of of("pyramid-interior")) if (c.id !== "pyramid.exit") everyValue(c.id);
    run("pyramid.section", "show");
    expect(useExploration.getState().panel).toBe("mission");
    expect(limits().section_map).toBe("open");
    run("pyramid.section", "hide");
    expect(useExploration.getState().panel).toBe("none");
    expect(run("pyramid.voids", "show").state).toMatch(/nobody can walk into them/);
    for (const fiction of ["bigvoid", "treasure", "exit", "tunnel-exit"]) expect(run("pyramid.inspect", fiction).status).toBe("not_supported");
    expect(useExploration.getState().teleport).toBeNull();
    expect(run("pyramid.exit").status).toBe("completed");
    expect(registered()).toEqual(ids("giza"));
  });
  it("the Nile valley: every season; the evidence room has no controls", async () => {
    open(<AncientEgyptPage />, "/history/ancient-egypt?place=nile");
    await lessonReady();
    await loaded("egypt-nile");
    expect(registry.world.conversationWorld).toBe("egypt-nile");
    everyValue("nile.season");
    run("nile.season", "peret");
    expect(limits().season).toBe("peret");
    cleanup();
    open(<AncientEgyptPage />, "/history/ancient-egypt?place=evidence");
    await waitFor(() => expect(registry.world.conversationWorld).toBe("egypt-evidence"), { timeout: 8000 });
    expect(registered()).toEqual([]);
  });
  it("does not claim to have entered while the lesson is still loading", () => {
    open(<AncientEgyptPage />, "/history/ancient-egypt");
    expect(run("giza.enter")).toMatchObject({ status: "failed_recoverable" });
  });
});

describe("geography", () => {
  it("globe, map and terrain: every control and value", async () => {
    open(<GeographyPage />, "/geography/explorer");
    await loaded("geo-explorer");
    await lessonReady();
    expect(registry.world.conversationWorld).toBe("geo-explorer");
    for (const c of of("geo-explorer")) {
      run("geo.view", "map");
      if (c.id === "geo.view") for (const v of ["map", "terrain"]) expect(run("geo.view", v).status).toBe("completed");
      else everyValue(c.id);
    }
    closes();
  });
  it("switches between globe, map and terrain where a 3D globe can be drawn", () => {
    const store = createGeoStore();
    const visits: string[] = [];
    const controls = geoControls({ store, visit: (id) => void visits.push(id), lesson: null, webgl: true });
    expect(controls["geo.view"]("globe").say).toMatch(/already/);
    expect(controls["geo.view"]("map").status).toBe("completed");
    expect(store.getState()).toMatchObject({ view: "globe", flat: true });
    controls["geo.view"]("terrain");
    expect(store.getState().view).toBe("terrain");
    expect(visits).toEqual(["terrain:india"]);
    expect(controls["geo.view"]("globe").say).toBe("The globe is now on the screen.");
    expect(store.getState()).toMatchObject({ view: "globe", flat: false });
  });
  it("refuses the 3D globe without WebGL, and layers while the terrain is open", async () => {
    open(<GeographyPage />, "/geography/explorer");
    await lessonReady();
    expect(run("geo.view", "globe").status).toBe("rejected_invalid_state");
    expect(run("geo.layer", "on", { layer: "monsoon" }).say).toMatch(/now on/);
    expect(limits().layers_on).toContain("monsoon");
    run("geo.terrain", "himalaya");
    expect(limits()).toMatchObject({ view: "terrain", region: "Himalaya and Ganga plain" });
    expect(run("geo.layer", "off", { layer: "monsoon" }).status).toBe("rejected_invalid_state");
    expect(run("geo.layer", "on", { layer: "volcanoes" }).status).toBe("not_supported");
    expect(run("geo.layer", "on").status).toBe("needs_clarification");
    run("geo.profile", "ghats-ew");
    expect(limits()).toMatchObject({ region: "Western Ghats and Deccan", profile: expect.stringContaining("Western Ghats") });
    run("geo.river", "ganga");
    expect(limits()).toMatchObject({ view: "flat map", river: "Ganga (Ganges)", selected: "river: Ganga (Ganges)" });
    expect(run("geo.river", "thames").status).toBe("not_supported");
    run("geo.ganga_point", "mouth");
    expect(limits().selected).toMatch(/Bay of Bengal/);
  });
  it("monsoon field trip: start and stop on the loaded landscape only", async () => {
    open(<GeographyPage />, "/geography/explorer?view=field&trip=monsoon");
    await loaded("field-monsoon");
    expect(registry.world.conversationWorld).toBe("field-monsoon");
    await waitFor(() => expect(registry.world.describe!().landscape).toBe("loaded"), { timeout: 8000 });
    expect(run("geo.monsoon", "stop").say).toMatch(/not running/);
    expect(run("geo.monsoon", "start").status).toBe("completed");
    expect(limits().monsoon).toBe("running");
    expect(run("geo.monsoon", "start").say).toMatch(/already running/);
    everyValue("geo.monsoon");
    expect(limits().monsoon).toBe("stopped");
    closes();
  });
  it("other field trips have no monsoon, and openStop still travels", async () => {
    open(<GeographyPage />, "/geography/explorer?view=field&trip=ganga");
    await waitFor(() => expect(registry.world.conversationWorld).toBe("field-ganga"), { timeout: 8000 });
    expect(registered()).toEqual([]);
    act(() => registry.world.openStop!("field:varanasi"));
    expect(limits().place).toMatch(/Varanasi/);
  });
});

describe("science laboratory", () => {
  it("registers every control, and the page follows the stores", async () => {
    open(<App />, "/science/electricity");
    await loaded("science-lab");
    await waitFor(() => expect(useExperimentStore.getState().phase).toBe("experiment"), { timeout: 8000 });
    await lessonReady();
    expect(registry.world.conversationWorld).toBe("science-lab");
    for (const part of ["battery", "switch", "bulb"]) {
      expect(run("lab.pick", part).status).toBe("completed");
      expect(run("lab.place").status).toBe("completed");
    }
    const before = useVoice.getState().turns.length;
    run("lab.connect", null, { from: "battery.pos", to: "switch.a" });
    run("lab.connect", null, { from: "switch.b", to: "bulb.a" });
    run("lab.connect", null, { from: "bulb.b", to: "battery.neg" });
    expect(run("lab.switch", "close").state).toBe("The bulb is on, and the switch controls it.");
    expect(limits()).toMatchObject({ bulb: "on", switch: "closed" });
    expect(useVoice.getState().turns.slice(before).map((t) => t.text)).toEqual(["The bulb is glowing! Now tell me why it works."]);
    run("lab.reset");
    expect(limits()).toMatchObject({ bulb: "off", switch: "open", wires: "none" });
    run("lab.demo");
    expect(limits()).toMatchObject({ bulb: "on", demonstration: expect.any(String) });
    expect(useVoice.getState().turns.slice(before)).toHaveLength(1); // the page does not congratulate a demonstration
    run("lab.undo");
    expect(limits()).toMatchObject({ bulb: "off", wires: "none" });
    for (const c of ["chemistry.state", "biology.part"]) everyValue(c);
    expect(useLab.getState().lifted).toBe("cell:mitochondrion");
    let was: boolean | undefined;
    act(() => void (was = registry.world.closePanel!()));
    expect(was).toBe(true);
    expect(useLab.getState().lifted).toBeNull();
    expect(run("physics.length", "50").status).toBe("completed");
    act(() => registry.world.explainFocus!());
    expect(useVoice.getState().turns.at(-1)!.text).toMatch(/^The pendulum station\./);
    act(() => registry.world.showHint!());
    expect(useExploration.getState().panel).toBe("mission");
  });
});
