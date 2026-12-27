/** The menu folded to icons, and the back button on inner pages. */
import type { Page } from "@playwright/test";
import { answers, api, control, expect, fill, press, say, see, test } from "./app";

const back = (page: Page) => control(page, "Back", "link");

test("every item of the folded menu can be pressed anywhere, and shows its name", async ({ page, account }) => {
  await page.goto("/studio/tools");
  await see(page, account.tool.name);
  await press(page, "Toggle Sidebar");
  const menu = page.getByRole("navigation", { name: "Main" });
  await expect.poll(async () => (await menu.boundingBox())!.width).toBeLessThan(60);

  const items = { Home: "/home", Chats: "/hub", Agents: "/studio/agents", Teams: "/studio/teams", Skills: "/studio/skills", Tools: "/studio/tools", Models: "/studio/models" };
  for (const [name, address] of Object.entries(items)) {
    const link = menu.getByRole("link", { name, exact: true });
    const { width, height } = (await link.boundingBox())!;
    for (const y of [2, height / 2, height - 2]) {
      // Fails when something else lies over this part of the item.
      await link.click({ position: { x: width / 2, y }, trial: true, timeout: 3000 });
    }
    await page.mouse.move(700, 500);
    await link.hover({ position: { x: width / 2, y: height - 3 } });
    await expect(page.getByRole("tooltip", { name })).toBeVisible();
    await link.click({ position: { x: width / 2, y: height - 3 } });
    await expect(page).toHaveURL(new RegExp(`${address}$`));
  }
});

test("back goes to the page before, and list pages have no back button", async ({ page, account }) => {
  await page.goto("/home");
  await see(page, "Your agents and teams");
  await expect(back(page)).toHaveCount(0);
  await press(page, "Agents", "link");
  await expect(page).toHaveURL(/\/studio\/agents$/);
  await expect(back(page)).toHaveCount(0);
  await page.getByRole("link", { name: /Meeting Scribe/ }).first().click();
  await see(page, "Who it is");
  await press(page, "Published");
  await press(page, "Open in the Hub", "link");
  await expect(page).toHaveURL(new RegExp(`/hub/c/${account.scribe.id}`));

  await back(page).click(); // from the chat to the agent, not to the list of chats
  await expect(page).toHaveURL(new RegExp(`/studio/agents/${account.scribe.id}$`));
  await back(page).click();
  await expect(page).toHaveURL(/\/studio\/agents$/);
});

test("back leaves a chat in one step, also after a message was sent", async ({ page, account }) => {
  await page.goto("/hub");
  await page.getByRole("link", { name: /Meeting Scribe/ }).first().click();
  await say(page, "Hello there");
  await answers(page, "You said: Hello there");
  await expect(page).toHaveURL(/threadId=/);
  await back(page).click();
  await expect(page).toHaveURL(/\/hub$/);
  await see(page, account.scribe.name);
});

test("a page opened directly goes back to its list", async ({ account, context }) => {
  const pages = {
    [`/hub/c/${account.scribe.id}`]: "/hub",
    "/studio/agents/new": "/studio/agents",
    [`/studio/agents/${account.scribe.id}`]: "/studio/agents",
    "/studio/teams/new": "/studio/teams",
    [`/studio/teams/${account.team.id}`]: "/studio/teams",
    "/studio/skills/new": "/studio/skills",
    [`/studio/skills/${account.skill.id}`]: "/studio/skills",
  };
  for (const [address, list] of Object.entries(pages)) {
    const tab = await context.newPage();
    await tab.goto(address);
    await back(tab).click();
    await expect(tab).toHaveURL(new RegExp(`${list}$`));
    await tab.close();
  }
});

test("back from something just saved goes to the list, not to an empty form", async ({ page, account }) => {
  await page.goto("/studio/skills");
  await see(page, account.skill.name);
  await press(page, "New skill", "link");
  await fill(page, "Name", "tender-notes");
  await fill(page, "Description", "Sums up tenders");
  await press(page, "Save");
  await expect(page).toHaveURL(/skills\/[0-9a-f-]{36}$/);
  await back(page).click();
  await expect(page).toHaveURL(/\/studio\/skills$/);
  await see(page, "tender-notes");

  await press(page, "Agents", "link");
  await press(page, "New agent", "link");
  await fill(page, "What the agent should do", "Write up meetings");
  await press(page, "Write a draft");
  await press(page, "Open and try it");
  await expect(page).toHaveURL(/agents\/[0-9a-f-]{36}$/);
  await back(page).click();
  await expect(page).toHaveURL(/\/studio\/agents$/);
});

test("back asks before unsaved changes are lost", async ({ page, account }) => {
  for (const [what, address, field] of [
    ["agents", account.scribe.id, "Description"], ["teams", account.team.id, "Description"], ["skills", account.skill.id, "Description"],
  ]) {
    await page.goto("/home");
    await press(page, what[0].toUpperCase() + what.slice(1), "link");
    await page.locator(`a[href='/studio/${what}/${address}']`).first().click();
    await expect(control(page, field, "textbox").first()).toBeVisible();
    await control(page, field, "textbox").first().fill("Something new");

    page.once("dialog", (dialog) => void dialog.dismiss());
    await back(page).click();
    await expect(control(page, field, "textbox").first()).toHaveValue("Something new");
    await expect(page).toHaveURL(new RegExp(`/studio/${what}/${address}$`));

    page.once("dialog", (dialog) => void dialog.accept());
    await back(page).click();
    await expect(page).toHaveURL(new RegExp(`/studio/${what}$`));
  }
  expect((await api(page, "GET", `/skills/${account.skill.id}`)).description).toBe("Writes up meetings");
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  test("the back button is beside the title", async ({ page, account }) => {
    await page.goto("/studio/agents");
    await page.getByRole("link", { name: /Meeting Scribe/ }).first().click();
    const button = (await back(page).boundingBox())!;
    const title = (await page.locator("header h1").boundingBox())!;
    expect(button.x + button.width).toBeLessThanOrEqual(title.x);
    expect(title.width).toBeGreaterThan(60);
    await back(page).click();
    await expect(page).toHaveURL(/\/studio\/agents$/);
    expect(account.username).toBeTruthy();
  });
});
