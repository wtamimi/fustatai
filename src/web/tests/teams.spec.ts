/** The team canvas. */
import type { Locator, Page } from "@playwright/test";
import { api, control, expect, fill, gone, noDialog, press, say, see, test } from "./app";

const cards = (page: Page) => page.locator(".react-flow__node");
const card = (page: Page, name: string) => cards(page).filter({ hasText: name }).first();
const palette = (page: Page, name: string) => page.locator("aside[aria-label='Things to add'] [role=button]").filter({ hasText: name }).first();

async function middle(target: Locator) {
  const box = (await target.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** In small steps, because both the palette and the canvas follow the pointer. */
async function drag(page: Page, from: Locator, to: { x: number; y: number }) {
  await from.scrollIntoViewIfNeeded();
  const start = await middle(from);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 20, start.y + 15, { steps: 5 });
  await page.waitForTimeout(250);
  await page.mouse.move(to.x, to.y, { steps: 15 });
  await page.waitForTimeout(250);
  await page.mouse.up();
}

test("a new team: agents by click and by dragging, then a skill on a card", async ({ page, account }) => {
  await page.goto("/studio/teams/new");
  await see(page, "Add the agents this team needs");
  await palette(page, "Meeting Scribe").click();
  await expect(cards(page)).toHaveCount(2);
  const canvas = (await page.locator(".react-flow").boundingBox())!;
  await drag(page, palette(page, "Budget Clerk"), { x: canvas.x + canvas.width * 0.75, y: canvas.y + canvas.height * 0.8 });
  await expect(cards(page)).toHaveCount(3);

  await press(page, "Save");
  await see(page, "Give the team a name");
  await fill(page, "Name", "Event Team");
  await fill(page, "Description", "Runs events");
  await fill(page, "How it hands out the work", "Ask the scribe first.");
  await press(page, "Save");
  await expect(page).toHaveURL(/teams\/[0-9a-f-]{36}/);

  await page.reload();
  await expect(cards(page)).toHaveCount(3);
  await page.waitForTimeout(500); // the canvas zooms to fit
  await drag(page, palette(page, "meeting-notes"), await middle(card(page, "Budget Clerk")));
  await expect(card(page, "Budget Clerk")).toContainText("meeting-notes");
  await press(page, "Save");
  await see(page, "1 agent was changed too.");
  expect((await api(page, "GET", `/agents/${account.clerk.id}`)).skills).toHaveLength(1);
});

test("a tool can't go on the lead", async ({ page, account }) => {
  await page.goto(`/studio/teams/${account.team.id}`);
  await expect(cards(page)).toHaveCount(3);
  await page.waitForTimeout(500);
  await drag(page, palette(page, "Echo"), await middle(card(page, "Launch Team")));
  await see(page, "Tools go on an agent");
});

test("a moved card stays where it was put", async ({ page, account }) => {
  await page.goto(`/studio/teams/${account.team.id}`);
  await expect(cards(page)).toHaveCount(3);
  await page.waitForTimeout(500);
  const from = await middle(card(page, "Budget Clerk"));
  await drag(page, card(page, "Budget Clerk"), { x: from.x + 60, y: from.y + 40 });
  await press(page, "Save");
  const place = async () => ((await api(page, "GET", `/orchestrators/${account.team.id}`)).layout as { nodes?: Record<string, { x: number }> } | null)?.nodes?.[`agent:${account.clerk.id}`];
  await expect.poll(place).toBeTruthy();
  const { x } = (await place())!;
  await page.reload();
  await expect(page.locator(`.react-flow__node[data-id='agent:${account.clerk.id}']`)).toHaveAttribute("style", new RegExp(`translate\\(${x}px`));
});

test("agents leave the team from their panel and with the Delete key", async ({ page, account }) => {
  await page.goto(`/studio/teams/${account.team.id}`);
  await expect(cards(page)).toHaveCount(3);
  await card(page, "Budget Clerk").click();
  await press(page, "Remove from team");
  await expect(cards(page)).toHaveCount(2);
  await card(page, "Meeting Scribe").click();
  await page.keyboard.press("Delete");
  await expect(cards(page)).toHaveCount(1);
  await page.reload(); // nothing was saved
  await expect(cards(page)).toHaveCount(3);
});

test("a team is tried in place and deleted, and its agents stay", async ({ page, account }) => {
  await page.goto(`/studio/teams/${account.team.id}`);
  await press(page, "Try the team");
  await see(page, "Try Launch Team");
  await say(page, "Hi team");
  await see(page, "Asked Budget Clerk");
  await press(page, "Hide Try Launch Team");
  await gone(page, "Asked Budget Clerk");
  await press(page, "Try the team");
  await see(page, "Asked Budget Clerk"); // the chat is still there
  await page.keyboard.press("Escape");
  await gone(page, "Asked Budget Clerk");
  await page.goto("/studio/teams");
  await press(page, "More for Launch Team");
  await press(page, "Delete", "menuitem");
  await press(page, "Delete");
  await see(page, "Deleted Launch Team");
  expect(await api<unknown[]>(page, "GET", "/agents/")).toHaveLength(3);
});

test("a team has its own icon or its agents' tiles", async ({ page, account }) => {
  const icon = async () => (await api(page, "GET", `/orchestrators/${account.team.id}`)).icon;
  await page.goto(`/studio/teams/${account.team.id}`);
  await press(page, "Change icon");
  await page.getByRole("dialog").getByRole("radio").first().click();
  await noDialog(page);
  await press(page, "Save");
  await expect.poll(icon).toBeTruthy();
  await press(page, "Change icon");
  await press(page, "Use its agents' tiles");
  await noDialog(page);
  await press(page, "Save");
  await expect.poll(icon).toBeNull();
});

test("a hand-over keeps the agent's name after it left the team", async ({ page, account }) => {
  await page.goto(`/hub/c/${account.team.id}`);
  await say(page, "Good morning, Budget Clerk");
  await see(page, "Asked Budget Clerk");
  await api(page, "PUT", `/orchestrators/${account.team.id}`, { ...account.team, agents: [], skills: [] });
  await page.reload();
  await see(page, "Asked Budget Clerk");
  await gone(page, /agent_[0-9a-f]/);
});

test("addresses from earlier versions still work", async ({ page, account }) => {
  for (const [from, to] of [
    [`/studio/orchestrators/${account.team.id}/designer`, `/studio/teams/${account.team.id}`],
    ["/studio/orchestrators", "/studio/teams"], ["/studio/mcp-servers", "/studio/tools"],
    ["/studio/llm-connections", "/studio/models"], ["/studio", "/studio/agents"],
  ]) {
    await page.goto(from);
    await expect(page).toHaveURL(new RegExp(`${to}$`));
  }
  await expect(control(page, "New agent", "link").first()).toBeVisible();
});
