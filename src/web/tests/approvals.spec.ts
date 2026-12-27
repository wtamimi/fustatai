/** People stay in charge: nothing runs before the answer, alone, several at once, in a team and in a deep agent. */
import type { Page } from "@playwright/test";
import { answers, api, control, expect, fill, gone, newAgent, newTeam, openChat, press, requests, say, see, test } from "./app";

const CHOICES: { name: string; act: (page: Page) => Promise<void>; shows: string[] }[] = [
  { name: "Allow", act: (page) => press(page, "Allow"), shows: ["Done. I got back: echo: practice text 1", "You allowed it"] },
  {
    name: "Edit request",
    act: async (page) => { await press(page, "Edit request"); await fill(page, "Text", "my own words"); await press(page, "Run edited request"); },
    shows: ["echo: my own words", "You edited it"],
  },
  {
    name: "Reply instead",
    act: async (page) => { await press(page, "Reply instead"); await fill(page, "Your reply", "Use the March figures"); await press(page, "Send reply"); },
    shows: ["instead of running the tool: Use the March figures", "You replied instead", "Didn't use Echo"],
  },
  { name: "Skip", act: (page) => press(page, "Skip"), shows: ["You skipped it"] },
];

for (const { name, act, shows } of CHOICES) {
  test(`${name}, and what you decided is still there after a reload`, async ({ page, account }) => {
    await openChat(page, account.scribe);
    await say(page, "Please echo");
    await expect(requests(page)).toHaveCount(1);
    await see(page, "Can I use echo?");
    await see(page, "Nothing runs until you answer.");
    await expect(control(page, "Message", "textbox")).toBeDisabled();
    await act(page);
    await answers(page, "Done. I got back");
    await expect(requests(page)).toHaveCount(0);
    for (const text of shows) await see(page, text);
    await page.reload();
    for (const text of shows) await see(page, text);
  });

  test(`inside a team: ${name}`, async ({ page, account }) => {
    await openChat(page, account.team);
    await say(page, "Meeting Scribe, please echo");
    await expect(requests(page)).toHaveCount(1);
    await expect(requests(page)).toContainText("Can Meeting Scribe use echo?");
    await act(page);
    await answers(page, "Done. I got back");
    await expect(requests(page)).toHaveCount(0);
  });
}

test("an edited request shows both versions", async ({ page, account }) => {
  await openChat(page, account.scribe);
  await say(page, "Please echo");
  await CHOICES[1].act(page);
  await page.getByRole("button", { name: /You edited it/ }).click();
  await see(page, "What the agent asked for");
  await see(page, "What ran, after your edit");
});

test("two requests at once are answered one by one", async ({ page, account }) => {
  await openChat(page, account.scribe);
  await say(page, "Please echo twice");
  await expect(requests(page)).toHaveCount(2);
  await requests(page).first().getByRole("button", { name: "Allow" }).click();
  await expect(requests(page)).toHaveCount(1);
  await see(page, "Answered, goes on after the other requests");
  await gone(page, "Done. I got back");
  await press(page, "Skip");
  await answers(page, "Done. I got back: echo: practice text 1");
  await gone(page, "echo: practice text 2");
});

test("a team where both agents ask at once, also with the same Arabic name", async ({ page, account }) => {
  const tools = { mcp_servers: [{ mcp_server_id: account.tool.id }] };
  const twins = [await newAgent(page, account.model, "كاتب المحاضر", tools), await newAgent(page, account.model, "كاتب المحاضر", tools)];
  await openChat(page, await newTeam(page, account.model, "فريق الاجتماعات", twins));
  await say(page, "Please have everyone echo");
  await expect(requests(page)).toHaveCount(2);
  await see(page, "Can كاتب المحاضر use echo?");
  await press(page, "Allow");
  await expect(requests(page)).toHaveCount(1);
  await press(page, "Allow");
  await answers(page, "Done. I got back");
  await see(page, "Asked كاتب المحاضر");
  await gone(page, /agent_[0-9a-f]/); // how agents are called inside a graph
});

test("a deep agent's plan shows that it waits for you", async ({ page, account }) => {
  await openChat(page, account.deep);
  await say(page, "Use a tool and look into it");
  await expect(requests(page)).toHaveCount(1);
  await see(page, "waiting for you");
  await press(page, "Allow");
  await answers(page, "The note is ready");
  await see(page, "3 of 3 done");
});

test("a helper of a deep agent asks too", async ({ page, account }) => {
  await api(page, "PUT", `/agents/${account.deep.id}`, { ...account.deep, mcp_servers: [], skills: [], sub_agents: [{ sub_agent_id: account.scribe.id }] });
  await openChat(page, account.deep);
  await say(page, "Let your helper use a tool");
  await expect(requests(page)).toContainText("Can Meeting Scribe use echo?");
  await press(page, "Allow");
  await answers(page, "The note is ready");
});

test("a waiting request is on Home and in the menu", async ({ page, account }) => {
  await openChat(page, account.scribe);
  await say(page, "Please echo");
  await expect(requests(page)).toHaveCount(1);
  await page.goto("/home");
  await see(page, "Waiting for you");
  await see(page, "Wants to use echo");
  await press(page, "Review", "link");
  await press(page, "Allow");
  await answers(page, "Done. I got back");
  await page.goto("/home");
  await see(page, "Recent chats");
  await gone(page, "Waiting for you");
});

test("the same request open in two tabs counts once", async ({ page, account, context }) => {
  await openChat(page, account.scribe);
  await say(page, "Please echo, slowly");
  await expect(requests(page)).toHaveCount(1);
  const second = await context.newPage();
  await second.goto(page.url());
  await expect(requests(second)).toHaveCount(1);
  await press(page, "Allow");
  await press(second, "Allow");
  await see(second, "This chat is still working on the last request.");
  await see(page, "Practice model, not a real one");
  await page.reload();
  await expect(page.getByText("You allowed it")).toHaveCount(1);
});
