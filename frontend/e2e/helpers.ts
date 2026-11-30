import { expect, type Page } from "@playwright/test";

/** Low quality keeps software rendering fast; the tutorial card is not part of these journeys. */
export async function prepare(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("seekhscape.explore.v1", JSON.stringify({ quality: "low", mouseLock: false }));
    localStorage.setItem("seekhscape.tutorial.v1", "done");
    localStorage.setItem("seekhscape.speech.v1", "muted");
  });
}

export const problems = (page: Page) => {
  const list: string[] = [];
  page.on("pageerror", (e) => list.push(`pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy|Refused to/i.test(m.text())) list.push(`csp: ${m.text()}`);
  });
  return list;
};

export async function enterWorld(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByTestId("exploration-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Explore without capturing the mouse" }).click();
  await expect(page.getByRole("button", { name: /^Pause: controls/ })).toBeVisible();
}

export const answerBox = (page: Page) => page.getByLabel("Your answer to Chirag");

export async function say(page: Page, text: string) {
  // on the home page the box opens with "Type instead"
  const type = page.getByRole("button", { name: "Type instead" });
  await answerBox(page).or(type).first().waitFor();
  if (!(await answerBox(page).isVisible())) await type.click();
  await answerBox(page).fill(text);
  await page.getByRole("button", { name: "Send to Chirag" }).click();
  await expect(answerBox(page)).toHaveValue("", { timeout: 30_000 });
}

/** The caption on screen: what Chirag last said or asked. */
export const dock = (page: Page) => page.getByRole("region", { name: /^Voice dock/ });

export async function openPlaces(page: Page) {
  await page.getByRole("button", { name: /^Pause: controls/ }).click();
  return page.getByRole("dialog", { name: /^Paused/ });
}

export async function conversationApi(page: Page, body: Record<string, unknown>) {
  await page.route("**/api/conversation/message", (r) =>
    r.fulfill({
      json: { message: "", language: "en", input_language: "en", intent: "GENERAL_QA", confidence: 0.9, provider: "openai", provider_status: "used", actions: [], requires_confirmation: false, pending_action: null, options: [], sources: [], grounded: false, note: null, ...body },
    }),
  );
}
