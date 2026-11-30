/** Automated WCAG 2.2 A/AA rules (axe) plus keyboard, focus, reduced-motion, reflow and microphone checks. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { answerBox, enterWorld, openPlaces, prepare } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function scan(page: import("@playwright/test").Page) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => `${n.target.join(" ")} :: ${n.any[0]?.message ?? ""}`).join(" | ")} [${v.nodes.length}]`);
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await prepare(page);
});

for (const path of ["/", "/science", "/history", "/geography", "/science/circuit-workshop", "/geography/explorer"])
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await page.waitForTimeout(1500);
    expect(await scan(page)).toEqual([]);
  });

test("axe: a world's entry card, exploring and mission panel", async ({ page }) => {
  test.slow(); // scans of a software-rendered world can take minutes on a small machine
  await page.goto("/history/india?site=mohenjo-daro");
  await expect(page.getByRole("dialog", { name: "Mohenjo-daro" })).toBeVisible();
  await page.waitForTimeout(2000);
  expect.soft(await scan(page), "entry card").toEqual([]);
  await page.getByRole("button", { name: "Explore without capturing the mouse" }).click();
  expect.soft(await scan(page), "exploring").toEqual([]);
  await page.getByRole("button", { name: /Mission 1 of/ }).click();
  expect.soft(await scan(page), "mission panel").toEqual([]);
});

test("axe: a world's pause menu, inspector and voice options", async ({ page }) => {
  test.slow(); // scans of a software-rendered world can take minutes on a small machine
  await enterWorld(page, "/history/india?site=mohenjo-daro");
  const menu = await openPlaces(page);
  expect.soft(await scan(page), "pause menu").toEqual([]);
  await menu.getByRole("button", { name: /drain covers/ }).click();
  await expect(page.getByRole("complementary", { name: "Covered street drain" })).toBeVisible();
  expect.soft(await scan(page), "inspector").toEqual([]);
  await page.getByRole("button", { name: "Show conversation and voice options" }).click();
  expect.soft(await scan(page), "voice options").toEqual([]);
});

test("axe: laboratory", async ({ page }) => {
  await enterWorld(page, "/science/electricity");
  await page.getByRole("button", { name: /Mission 1 of/ }).click();
  expect(await scan(page)).toEqual([]);
});

test("keyboard only: skip link, then open the dock, ask and read the answer", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.getByRole("button", { name: /Talk to Chirag/ }).last().focus();
  await page.keyboard.press("Enter");
  await answerBox(page).focus();
  await page.keyboard.type("What is photosynthesis?");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: /^Voice dock/ })).toContainText(/chloroplast/i);
});

test("keyboard only: enter a world, open an object from the list, close it; focus goes in and comes back", async ({ page }) => {
  await page.goto("/history/india?site=sanchi");
  const start = page.getByRole("button", { name: "Start exploring" });
  // The world must be ready first: on a slow machine keys pressed while it loads are handled late and out of step.
  await expect(page.getByText(/^Loading /)).toHaveCount(0, { timeout: 180_000 });
  await expect(start).toBeFocused();
  const free = page.getByRole("button", { name: "Explore without capturing the mouse" });
  await page.keyboard.press("Tab");
  await expect(free).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const pause = page.getByRole("button", { name: /^Pause: controls/ });
  await pause.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Resume exploring" })).toBeFocused();
  const item = page.getByRole("button", { name: /Inspect the south gateway/ });
  await item.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("complementary", { name: /South gateway/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(pause).toBeFocused();
});

test("walking keys typed into the answer box do not move the player", async ({ page }) => {
  await enterWorld(page, "/history/india?site=mohenjo-daro");
  const compass = page.locator("span", { hasText: / · \d+ m/ }).first();
  const before = await compass.textContent();
  await answerBox(page).focus();
  await page.keyboard.down("w");
  await page.waitForTimeout(1500);
  await page.keyboard.up("w");
  expect(await compass.textContent()).toBe(before);
  expect(await answerBox(page).inputValue()).toMatch(/^w+$/);
});

test("reduced motion: the home video does not play", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("hero-video")).toHaveCount(0);
});

test("400% zoom (320 px): pages reflow without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/", "/science", "/history", "/geography"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
});

test("touch targets: buttons and links in a world are at least 24 by 24 px", async ({ page }) => {
  await enterWorld(page, "/history/india?site=sanchi");
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, a, input, select")]
      .filter((e) => e.offsetParent && e.getBoundingClientRect().width > 1)
      .map((e) => ({ n: e.getAttribute("aria-label") ?? e.textContent, r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 24 || r.height < 24)
      .map(({ n, r }) => `${n} ${Math.round(r.width)}x${Math.round(r.height)}`),
  );
  expect(small).toEqual([]);
});

test("the microphone starts only on a click, a clear sentence is sent without Send, and it stops when the page is hidden", async ({ page }) => {
  await page.addInitScript(() => {
    const log: string[] = [];
    Object.assign(window, { __mic: log, __say: true });
    class Fake {
      lang = ""; continuous = false; interimResults = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onstart: (() => void) | null = null;
      start() {
        log.push("start");
        setTimeout(() => this.onstart?.(), 10);
        if ((window as unknown as { __say: boolean }).__say) setTimeout(() => this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, length: 1, 0: { transcript: "what is photosynthesis", confidence: 0.93 } }] }), 300);
      }
      stop() { log.push("stop"); setTimeout(() => this.onend?.(), 10); }
      abort() { log.push("abort"); setTimeout(() => this.onend?.(), 10); }
    }
    Object.assign(window, { SpeechRecognition: Fake, webkitSpeechRecognition: Fake });
  });
  const mic = () => page.evaluate(() => (window as unknown as { __mic: string[] }).__mic);
  await page.goto("/");
  await page.waitForTimeout(1500);
  expect(await mic(), "greeting does not open the microphone").toEqual([]);
  const asked = page.waitForRequest("**/api/conversation/message");
  await page.getByRole("button", { name: "Talk to Chirag", exact: true }).click();
  expect((await asked).postDataJSON().text).toMatch(/photosynthesis/);
  await expect(page.getByText(/chloroplast/i).first()).toBeVisible();
  expect((await mic()).filter((x) => x === "start")).toHaveLength(1);
  await page.evaluate(() => Object.assign(window, { __say: false }));
  await page.getByRole("button", { name: "Talk to Chirag", exact: true }).click();
  await expect.poll(async () => (await mic()).filter((x) => x === "start").length).toBe(2);
  const before = (await mic()).length;
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(async () => (await mic()).slice(before).join()).toMatch(/stop|abort/);
});
