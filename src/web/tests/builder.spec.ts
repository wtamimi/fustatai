/** The agent builder. */
import { answers, api, control, expect, fill, gone, noDialog, pick, press, say, see, signUp, test } from "./app";

const open = (page: Parameters<typeof api>[0], agent: { id: string }) => page.goto(`/studio/agents/${agent.id}`);

test("an icon from the presets is kept and shown everywhere", async ({ page, account }) => {
  await open(page, account.scribe);
  await press(page, "Change icon");
  const choices = page.getByRole("dialog").getByRole("radio");
  await expect(choices).toHaveCount(40);
  await choices.nth(37).click();
  await noDialog(page);
  await see(page, "Unsaved changes");
  await press(page, "Save");
  await gone(page, "Unsaved changes");
  expect((await api(page, "GET", `/agents/${account.scribe.id}`)).icon).not.toBe("copper-petals");
  const drawing = await page.locator("header svg[viewBox='0 0 48 48']").first().innerHTML();
  for (const address of ["/home", "/hub", "/studio/agents"]) {
    await page.goto(address);
    await see(page, "Meeting Scribe");
    await expect.poll(() => page.locator("svg").evaluateAll((all, wanted) => all.some((svg) => svg.innerHTML === wanted), drawing)).toBe(true);
  }
});

test("the icon picker works from the keyboard", async ({ page, account }) => {
  await open(page, account.scribe);
  await control(page, "Change icon").focus();
  await page.keyboard.press("Enter");
  await see(page, "Pick an icon");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await noDialog(page);
  await see(page, "Unsaved changes");
});

test("an empty field stops the save and says what is missing", async ({ page, account }) => {
  await open(page, account.scribe);
  await fill(page, "Your role is…", "");
  await press(page, "Save");
  await see(page, "Say who the agent is");
  await fill(page, "Your role is…", "a patient editor");
  await press(page, "Save");
  await gone(page, "Unsaved changes");
  expect((await api(page, "GET", `/agents/${account.scribe.id}`)).role).toBe("a patient editor");
});

test("skills, tools and documents can be added and taken off", async ({ page, account }) => {
  await open(page, account.scribe);
  await press(page, "Add a skill, tool or knowledge");
  await press(page, "meeting-notes", "checkbox");
  await press(page, "Done");
  await noDialog(page);
  await see(page, "Skill, read when needed");
  await press(page, "Remove Echo");
  await press(page, "Documents", "switch");
  await press(page, "Save");
  await gone(page, "Unsaved changes");
  const saved = await api(page, "GET", `/agents/${account.scribe.id}`);
  expect(saved).toMatchObject({ skills: [{ skill_id: account.skill.id }], mcp_servers: [], settings: { documents: false } });
});

test("a blank deep agent with a helper, and back to a plain agent", async ({ page, account }) => {
  await page.goto("/studio/agents/new?blank=deep");
  await fill(page, "Name", "Planner");
  await fill(page, "Description", "Plans long work");
  await fill(page, "Your role is…", "a planner");
  await fill(page, "Your task is…", "to plan");
  await fill(page, "How it works", "Plan first.");
  await press(page, "Add a skill, tool, knowledge or agent");
  await press(page, account.clerk.name, "checkbox");
  await expect(control(page, account.deep.name, "checkbox")).toHaveCount(0); // a deep agent can't be a helper
  await press(page, "Done");
  await noDialog(page);
  await see(page, "Agent, gets handed tasks");
  await press(page, "Save");
  await expect(page).toHaveURL(/agents\/[0-9a-f-]{36}/);
  await say(page, "Look into it");
  await answers(page, "The note is ready");

  await pick(page, "Kind of agent", "Agent, one job in one go");
  await gone(page, "gets handed tasks");
  await press(page, "Save");
  await gone(page, "Unsaved changes");
  const all = await api<{ name: string }[]>(page, "GET", "/agents/");
  expect(all.find((agent) => agent.name === "Planner")).toMatchObject({ agent_type: "standard", sub_agents: [] });
});

test("the chat beside the settings can be resized, hidden and shown again", async ({ page, account }) => {
  const panel = page.getByRole("region", { name: "Try it", exact: true });
  const edge = control(page, "Resize Try it", "separator");
  const width = async () => Math.round((await panel.boundingBox())!.width);
  await open(page, account.scribe);
  await say(page, "Hello there");
  await answers(page, "You said: Hello there");

  const before = await width();
  const box = (await edge.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, 400);
  await page.mouse.down();
  await page.mouse.move(box.x - 150, 420, { steps: 8 });
  await page.mouse.up();
  await expect.poll(width).toBeGreaterThan(before + 120);
  const dragged = await width();
  await edge.press("ArrowRight");
  await expect.poll(width).toBeLessThan(dragged - 20);
  await edge.press("End");
  await expect.poll(width).toBe(320);
  await edge.press("Home"); // the settings keep room
  expect((await page.locator("#who").boundingBox())!.width).toBeGreaterThan(250);

  await press(page, "Hide Try it");
  await expect(panel).toBeHidden();
  await expect(control(page, "Show Try it")).toBeFocused();
  await page.reload();
  await see(page, "Who it is");
  await expect(panel).toBeHidden();
  await page.goto(`/studio/skills/${account.skill.id}`); // the same choice for skills
  await see(page, "Supporting files");
  await press(page, "Show Try it");
  await expect(panel).toBeVisible();
  const wide = await width();
  await edge.dblclick();
  await expect.poll(width).toBeLessThan(wide);
});

test("an agent can be unpublished", async ({ page, account }) => {
  await open(page, account.clerk);
  await press(page, "Published");
  await press(page, "Unpublish");
  await noDialog(page);
  await see(page, "Not published yet");
  await page.goto("/hub");
  await see(page, "Meeting Scribe");
  await gone(page, "Budget Clerk for the checks");
});

test("an agent in use can't be deleted, a free one can", async ({ page, account, expectErrors }) => {
  expectErrors(/409/);
  await page.goto("/studio/agents");
  await press(page, "More for Meeting Scribe");
  await press(page, "Delete", "menuitem");
  await press(page, "Delete");
  await see(page, "Meeting Scribe is still used by the team Launch Team and the deep agent Research Lead. Take it off there first.");
  await noDialog(page);
  await press(page, "More for Research Lead");
  await press(page, "Delete", "menuitem");
  await press(page, "Delete");
  await see(page, "Deleted Research Lead");
  expect(await api<unknown[]>(page, "GET", "/agents/")).toHaveLength(2);
  expect((await api(page, "GET", `/orchestrators/${account.team.id}`)).agents).toHaveLength(2);
});

test("someone else's agent can't be opened", async ({ account, browser, expectErrors, baseURL }) => {
  expectErrors(/404/);
  const other = await (await browser.newContext({ baseURL })).newPage();
  await signUp(other);
  await open(other, account.scribe);
  await see(other, "This agent doesn't exist, or it belongs to someone else.");
  await other.context().close();
});
