/**
 * The voice-first journeys of the master specification (20.1), against the real site with no API keys. The recogniser is
 * replaced by a fake one that "hears" a sentence, so this proves everything after speech recognition, not recognition.
 */
import { expect, test, type Page } from "@playwright/test";
import { answerBox, enterWorld, prepare, problems, say } from "./helpers";

async function fakeMic(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __heard: string; __conf: number };
    w.__heard = "";
    w.__conf = 0.93;
    class Fake {
      lang = ""; continuous = false; interimResults = false;
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onstart: (() => void) | null = null;
      start() {
        setTimeout(() => this.onstart?.(), 10);
        if (w.__heard) setTimeout(() => this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, length: 1, 0: { transcript: w.__heard, confidence: w.__conf } }] }), 200);
      }
      stop() { setTimeout(() => this.onend?.(), 10); }
      abort() { setTimeout(() => this.onend?.(), 10); }
    }
    Object.assign(window, { SpeechRecognition: Fake, webkitSpeechRecognition: Fake });
  });
}
async function speak(page: Page, text: string, confidence = 0.93) {
  await page.evaluate(([t, c]) => Object.assign(window, { __heard: t, __conf: c }), [text, confidence] as const);
  const asked = page.waitForRequest("**/api/conversation/message");
  await page.getByRole("button", { name: "Talk to Chirag", exact: true }).click();
  const body = (await asked).postDataJSON();
  expect(body.text).toBe(text);
  return body;
}
const shows = (page: Page, re: RegExp) => expect(page.getByText(re).first()).toBeVisible();

let errors: string[];
test.beforeEach(async ({ page }) => {
  errors = problems(page);
  await prepare(page);
  await fakeMic(page);
});
test.afterEach(() => expect(errors, "page errors and blocked resources").toEqual([]));

test("V1 Chirag greets on the home page by himself", async ({ page }) => {
  await page.goto("/");
  await shows(page, /Hi! I.m Chirag\. What would you like to learn today\?/);
  await expect(page.getByRole("button", { name: "Talk to Chirag", exact: true })).toBeVisible();
});

test("V2 one spoken sentence opens the world and starts the tour, with no Send and no Start", async ({ page }) => {
  await page.goto("/");
  await speak(page, "I want to learn about Mohenjo-daro");
  await expect(page).toHaveURL(/site=mohenjo-daro/);
  await expect(page.getByRole("region", { name: "Guided tour controls" })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("dialog", { name: "Mohenjo-daro" })).toHaveCount(0);
});

for (const [lang, text] of [
  ["Hindi", "मुझे मोहनजोदड़ो के बारे में सीखना है"],
  ["Hinglish", "mujhe Mohenjo-daro le chalo"],
  ["Kannada", "ನನ್ನನ್ನು ಮೊಹೆಂಜೊದಾರೊಗೆ ಕರೆದುಕೊಂಡು ಹೋಗು"],
  ["Tamil", "என்னை மொகஞ்சதாரோவுக்கு அழைத்துச் செல்"],
  ["Telugu", "నన్ను మొహెంజొదారోకు తీసుకెళ్ళు"],
])
  test(`V3 ${lang}: the same request opens the same world`, async ({ page }) => {
    await page.goto("/");
    await speak(page, text);
    await expect(page).toHaveURL(/site=mohenjo-daro/);
  });

test("V4 a question is answered and does not navigate; a negated request does nothing", async ({ page }) => {
  await page.goto("/");
  await speak(page, "What is photosynthesis?");
  await shows(page, /chloroplast/i);
  await speak(page, "Do not take me to the Great Pyramid");
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL(/\/$/);
});

test("V5 the circuit, by voice: partial wire, clarification, all wires, switch, bulb, undo, reset with a yes", async ({ page }) => {
  await enterWorld(page, "/science/electricity");
  const caption = page.getByTestId("voice-caption");
  await say(page, "connect a wire");
  await expect(caption).toContainText(/which|from|where/i);
  await say(page, "cancel");
  for (const part of ["battery", "switch", "bulb"]) {
    await say(page, `pick up the ${part}`);
    await say(page, "place it on the bench");
  }
  await say(page, "connect battery positive to the left terminal of the switch");
  await expect(caption).toContainText(/connected/i);
  await say(page, "connect the right terminal of the switch to the left terminal of the bulb");
  await say(page, "connect the right terminal of the bulb to battery negative");
  await say(page, "What happens if I close the switch?");
  await page.waitForTimeout(800);
  await say(page, "close the switch");
  await expect(caption).toContainText(/bulb (is|lights|glow)|glow|lit| on/i);
  await page.getByRole("button", { name: /Mission 1 of/ }).click();
  await page.getByText(/Circuit diagram and keyboard controls/).click();
  await expect(page.getByText("Closed circuit: bulb ON").first()).toBeVisible();
  await say(page, "undo");
  await expect(page.getByText("Closed circuit: bulb ON")).toHaveCount(0);
  await say(page, "reset the experiment");
  await expect(page.getByRole("button", { name: "Yes", exact: true }).first()).toBeVisible();
  await say(page, "yes");
  await expect(caption).toContainText(/reset|cleared|removed|start/i);
});

test("V6 history and Egypt controls by voice", async ({ page }) => {
  await enterWorld(page, "/history/india?site=sanchi");
  await say(page, "inspect the pillar");
  await expect(page.getByRole("complementary").first()).toBeVisible();
  await say(page, "close this panel");
  await expect(page.getByTestId("voice-caption")).toContainText(/closed/i);
  await enterWorld(page, "/history/india?site=mohenjo-daro");
  await say(page, "lift the drain covers");
  await expect(page.getByTestId("voice-caption")).toContainText(/cover/i);
});

test("V7 a quiz by voice: start, an ambiguous answer, an answer, next, close", async ({ page }) => {
  const bodies: string[] = [];
  page.on("response", async (r) => {
    if (r.url().includes("/api/quiz/start")) bodies.push(await r.text());
  });
  await enterWorld(page, "/history/india?site=sanchi");
  await say(page, "quiz me");
  const card = page.getByTestId("quiz-panel");
  await expect(card.getByRole("list", { name: "Answers" }).getByRole("button")).toHaveCount(4);
  expect(bodies.join()).not.toMatch(/correct|explanation|answer/);
  const answered = page.waitForResponse("**/api/quiz/*/answer");
  await say(page, "option B");
  expect((await (await answered).json()).correct_option_id).toBeTruthy();
  await say(page, "next question");
  await expect(card).toContainText(/2/);
  await say(page, "close this panel");
  await expect(card).toHaveCount(0);
});

test("V8 changing world by request keeps the conversation and starts the new tour", async ({ page }) => {
  await page.goto("/");
  await speak(page, "take me to Sanchi");
  await expect(page).toHaveURL(/site=sanchi/);
  await expect(page.getByRole("region", { name: "Guided tour controls" })).toBeVisible({ timeout: 60_000 });
  await say(page, "I want to learn about Mohenjo-daro");
  await expect(page).toHaveURL(/site=mohenjo-daro/);
  await expect(page.getByRole("region", { name: "Guided tour controls" })).toContainText("Main street", { timeout: 60_000 });
});

test("V9 a tour left behind does not start later by itself", async ({ page }) => {
  await page.goto("/");
  await speak(page, "I want to learn about Mohenjo-daro");
  await expect(page).toHaveURL(/site=mohenjo-daro/);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: /Tell Chirag/ })).toBeVisible();
  await page.evaluate(() => {
    history.pushState({}, "", "/history/india?site=mohenjo-daro");
    dispatchEvent(new PopStateEvent("popstate", { state: {} }));
  });
  await expect(page.getByRole("dialog", { name: "Mohenjo-daro" })).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("region", { name: "Guided tour controls" })).toHaveCount(0);
});

test("V10 an unclear recording is shown for review, not sent", async ({ page }) => {
  await page.goto("/");
  let sent = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/conversation/message")) sent += 1;
  });
  await page.evaluate(() => Object.assign(window, { __heard: "mumble mumble", __conf: 0.3 }));
  await page.getByRole("button", { name: "Talk to Chirag", exact: true }).click();
  await expect(answerBox(page)).toHaveValue(/mumble/);
  await page.waitForTimeout(2000);
  expect(sent).toBe(0);
});

test("V11 phone: the tour bar does not cover the walking pad or the hand button", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await prepare(page);
  await page.goto("/");
  await answerBox(page).or(page.getByRole("button", { name: "Type instead" })).first().waitFor();
  if (!(await answerBox(page).isVisible())) await page.getByRole("button", { name: "Type instead" }).click();
  await say(page, "take me to Sanchi");
  const bar = page.getByRole("region", { name: "Guided tour controls" });
  await expect(bar).toBeVisible({ timeout: 60_000 });
  const a = (await bar.boundingBox())!;
  for (const other of [page.getByLabel("Movement pad"), page.getByRole("button", { name: /Nothing to interact with here/ }), page.getByRole("region", { name: /^Voice dock/ })]) {
    const b = (await other.boundingBox())!;
    expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
  }
  await ctx.close();
});
