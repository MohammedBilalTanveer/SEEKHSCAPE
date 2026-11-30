/** Measures, and checks only the budgets that must hold on any machine. Numbers are printed for docs/PERFORMANCE.md. */
import { expect, test, type Page } from "@playwright/test";
import { enterWorld, prepare } from "./helpers";

const transferred = async (page: Page) =>
  page.evaluate(() => {
    const all = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const kb = (f: (n: string) => boolean) => Math.round(all.filter((r) => f(r.name)).reduce((n, r) => n + r.transferSize, 0) / 1024);
    return { js: kb((n) => n.endsWith(".js")), models: kb((n) => n.includes(".glb")), textures: kb((n) => n.includes("/textures/")), video: kb((n) => n.includes("/media/")), total: kb(() => true), requests: all.length };
  });

test("home loads no 3D engine, model or texture", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "networkidle" });
  const t = await transferred(page);
  const paint = await page.evaluate(() => Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? -1));
  console.log("PERF home", JSON.stringify({ ...t, firstContentfulPaintMs: paint }));
  expect(t.models + t.textures).toBe(0);
  expect(await page.evaluate(() => performance.getEntriesByType("resource").some((r) => /three|r3f/.test(r.name)))).toBe(false);
});

for (const [name, path, own] of [
  ["laboratory", "/science/electricity", /science_lab|lab_props/],
  ["mohenjo-daro", "/history/india?site=mohenjo-daro", /mohenjo_daro/],
  ["sanchi", "/history/india?site=sanchi", /sanchi/],
  ["giza", "/history/ancient-egypt", /giza/],
  ["pyramid", "/history/ancient-egypt?place=interior", /pyramid_interior/],
  ["gaumukh", "/geography/explorer?view=field&trip=ganga", /nature/],
] as const)
  test(`${name} loads only its own models`, async ({ page }) => {
    await prepare(page);
    const t0 = Date.now();
    await enterWorld(page, path);
    await page.waitForLoadState("networkidle");
    const models = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name).filter((n) => n.includes(".glb")));
    console.log("PERF", name, JSON.stringify({ ...(await transferred(page)), readyMs: Date.now() - t0 }));
    expect(models.length).toBeGreaterThan(0);
    for (const m of models) expect(m).toMatch(own);
  });

test("switching worlds repeatedly does not keep growing memory", async ({ page }) => {
  test.setTimeout(420_000);
  await prepare(page);
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => {
    for (let i = 0; i < 3; i++) await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    return Math.round(usedSize / 1048576);
  };
  await page.goto("/history/india?site=sanchi");
  const visit = async (n: string) => {
    await page.getByRole("tab", { name: n }).click();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(1200);
  };
  const samples: number[] = [];
  for (let i = 0; i < 6; i++) {
    for (const n of ["Mohenjo-daro", "Dholavira", "Sanchi"]) await visit(n);
    samples.push(await heap());
  }
  const canvases = await page.locator("canvas").count();
  console.log("PERF heapMB after each round", JSON.stringify(samples), "canvases", canvases);
  expect(canvases).toBe(1);
  // Round 1 and 2 fill the caches; after that the heap must be flat (allowing for collector noise).
  expect(samples[5] - samples[2]).toBeLessThan(40);
});
