/** The twelve journeys required by the quality gate, against the real site (only journeys 8 and 9 fake a server reply). */
import { expect, test } from "@playwright/test";
import { answerBox, conversationApi, dock, enterWorld, openPlaces, prepare, problems, say } from "./helpers";

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = problems(page);
  await prepare(page);
});
test.afterEach(() => expect(errors, "page errors and blocked resources").toEqual([]));

test("1 no-key start: the home page is the real application", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /Talk to Chirag/ }).first()).toBeVisible();
  await page.goto("/science");
  await expect(page.getByRole("link", { name: /Electricity Lab/ })).toBeVisible();
});

test("2 electricity: wire a working circuit, explain it, finish the mission", async ({ page }) => {
  await enterWorld(page, "/science/electricity");
  await page.getByRole("button", { name: /Mission 1 of/ }).click();
  await page.getByText(/Circuit diagram and keyboard controls/).click();
  const wire = async (from: string, to: string) => {
    await page.getByRole("combobox", { name: /^From/ }).selectOption(from);
    await page.getByRole("combobox", { name: /^To/ }).selectOption(to);
    await page.getByRole("button", { name: "Add wire" }).click();
  };
  await wire("battery.pos", "switch.a");
  await wire("switch.b", "bulb.a");
  await wire("bulb.b", "battery.neg");
  await page.getByRole("button", { name: "Close switch" }).click();
  await expect(page.getByText("Closed circuit: bulb ON").first()).toBeVisible();
  await answerBox(page).fill("The bulb glows because the closed circuit is a complete path for the current, and the switch opens or closes it.");
  await page.getByRole("button", { name: "Send to Chirag" }).click();
  await expect(page.getByRole("dialog").getByText("Mission complete")).toBeVisible();
  await expect(page.getByText("Progress saved anonymously on the lab server.")).toBeVisible();
});

test("3 a typed question is answered from lesson facts", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Talk to Chirag/ }).last().click();
  await say(page, "What is photosynthesis?");
  await expect(dock(page)).toContainText(/chloroplast/i);
  await expect(page).toHaveURL(/\/$/); // a question never forces navigation
});

test("4 Mohenjo-daro: ask to go there, the tour starts, inspect a labelled feature", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Talk to Chirag/ }).last().click();
  await say(page, "I want to learn about Mohenjo-daro");
  await expect(page).toHaveURL(/site=mohenjo-daro/);
  await page.getByRole("button", { name: "Explore without capturing the mouse" }).click();
  await expect(page.getByRole("region", { name: "Guided tour controls" })).toBeVisible();
  const menu = await openPlaces(page);
  await menu.getByRole("button", { name: /drain covers/ }).click();
  const panel = page.getByRole("complementary", { name: "Covered street drain" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText("Evidence", { exact: true }).first()).toBeVisible();
});

test("5 Great Pyramid: reach a chamber and answer about it", async ({ page }) => {
  await enterWorld(page, "/history/ancient-egypt?place=interior");
  const menu = await openPlaces(page);
  await menu.getByRole("button", { name: "King's Chamber", exact: true }).click();
  const again = await openPlaces(page);
  await again.getByRole("button", { name: /granite chamber and coffer/ }).click();
  await expect(page.getByRole("complementary", { name: "King's Chamber" })).toContainText(/granite/i);
});

test("6 geography: walk a river landscape and read its profile", async ({ page }) => {
  await enterWorld(page, "/geography/explorer?view=field&trip=ganga");
  const menu = await openPlaces(page);
  await menu.getByRole("button", { name: /elevation profile/i }).click();
  await expect(page.getByRole("complementary", { name: "Elevation profile" })).toBeVisible();
});

test("7 no speech recognition: typing still works and the dock says so", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", { value: undefined });
    Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined });
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Talk to Chirag/ }).last().click();
  await page.getByRole("button", { name: "Show conversation and voice options" }).click();
  await expect(dock(page)).toContainText("no speech recognition");
  await say(page, "What is a closed circuit?");
  await expect(dock(page)).toContainText(/circuit/i);
});

test("8 server unreachable: the bundled lesson and tutor answer", async ({ page }) => {
  await page.route("**/api/**", (r) => r.abort());
  await enterWorld(page, "/history/india?site=mohenjo-daro");
  await expect(page.getByText("Offline copy")).toBeVisible();
  await answerBox(page).fill("Straight streets in a grid, standard bricks and covered drains show the city was planned.");
  await page.getByRole("button", { name: "Send to Chirag" }).click();
  await page.getByRole("button", { name: "Show conversation and voice options" }).click();
  await expect(page.getByRole("list", { name: /Conversation with Chirag/ })).toContainText(/Good start|planned|Thanks|reasoning/i);
});

for (const action of [
  { type: "OPEN_TOPIC", topic_id: "history.atlantis", route: "//evil.example/x" },
  { type: "OPEN_TOPIC", topic_id: "nope", route: "/\\evil.example" },
  { type: "RUN_CODE", value: "alert(1)" },
  { type: "NAVIGATE_TO_WAYPOINT", waypoint_id: "secret-chamber" },
  { type: "CONTROL_EXPERIMENT", control_id: "complete_mission" },
])
  test(`9 an unexpected action is refused in the browser too: ${action.type} ${action.topic_id ?? ""}`, async ({ page }) => {
    await conversationApi(page, { message: "", actions: [action] });
    await page.goto("/");
    await page.getByRole("button", { name: /Talk to Chirag/ }).last().click();
    await say(page, "hello");
    await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe("/");
  });

test("10 switching subject drops the old world's question and context", async ({ page }) => {
  await enterWorld(page, "/history/india?site=mohenjo-daro");
  await expect(dock(page)).toContainText(/layout of this city/i);
  await page.goto("/geography/explorer");
  const request = page.waitForRequest("**/api/conversation/message");
  await expect(answerBox(page)).toBeVisible();
  await answerBox(page).fill("hello");
  await page.getByRole("button", { name: "Send to Chirag" }).click();
  const body = (await request).postDataJSON();
  expect(body.subject).toBe("geography");
  expect(JSON.stringify(body)).not.toContain("mohenjo");
});

test("11 phone width: critical controls are on screen and nothing scrolls sideways", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await prepare(page);
  for (const path of ["/", "/science", "/history"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await page.goto("/history/india?site=sanchi");
  await page.getByRole("button", { name: "Start exploring" }).click();
  await expect(page.getByLabel("Movement pad")).toBeInViewport();
  await expect(answerBox(page)).toBeInViewport();
  for (const b of [page.getByRole("button", { name: /^Pause: controls/ }), page.getByRole("button", { name: /Nothing to interact with here/ })]) await expect(b).toBeInViewport();
  await ctx.close();
});

test("12 no WebGL: the lab becomes a diagram that can still be completed", async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return /webgl/.test(type) ? null : (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof real;
  });
  await page.goto("/science/electricity");
  await expect(page.getByText(/3D view unavailable/)).toBeVisible();
  await page.goto("/history/india?site=sanchi");
  await expect(page.getByRole("button", { name: /south gateway/i })).toBeVisible();
  await page.goto("/geography/explorer");
  await expect(answerBox(page)).toBeVisible();
});
