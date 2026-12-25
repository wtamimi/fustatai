/** Skills, tools and models. */
import type { Page } from "@playwright/test";
import { api, control, ECHO, expect, fill, noDialog, pick, PRACTICE_TOOL, press, see, test } from "./app";

/** Picks one of the cards in the tool form, such as "Beside the service". */
const choose = (page: Page, title: string) => page.getByRole("radio", { name: title }).click();

async function seeWhatItCanDo(page: Page, tool: string, shows: string) {
  await press(page, `More for ${tool}`);
  await press(page, "See what it can do", "menuitem");
  await see(page, shows);
  await page.keyboard.press("Escape");
  await noDialog(page);
}

test("a skill can be written, saved and run", async ({ page, account }) => {
  await page.goto("/studio/skills");
  await see(page, account.skill.name);
  await press(page, "New skill", "link");
  await fill(page, "Name", "Risk Register!");
  await fill(page, "Description", "");
  await press(page, "Save");
  await see(page, "Say what the skill does and when to use it");
  await expect(control(page, "Name", "textbox")).toHaveValue("risk-register");
  await fill(page, "Description", "Keeps a risk register");
  await press(page, "Add a file");
  await fill(page, "File 1 path", "reference/template.md");
  await fill(page, "File 1 text", "# Template");
  await press(page, "Preview", "tab");
  await see(page, "When to use");
  await press(page, "SKILL.md", "tab");
  await see(page, "name: risk-register");
  await press(page, "Save");
  await expect(page).toHaveURL(/skills\/[0-9a-f-]{36}/);

  await fill(page, "A request this skill should handle", "Start a register");
  await press(page, "Run it");
  await see(page, "The agent answered without reading the skill");
  await fill(page, "A request this skill should handle", "Use the skill");
  await press(page, "Run it");
  await see(page, "The agent read the skill");
});

test("a SKILL.md can be imported and deleted", async ({ page, account }) => {
  await page.goto("/studio/skills");
  await see(page, account.skill.name);
  const text = "---\nname: brand-voice\ndescription: Our tone of voice\n---\n\n# Voice\nPlain words.";
  await page.locator("input[type=file]").setInputFiles({ name: "SKILL.md", mimeType: "text/markdown", buffer: Buffer.from(text) });
  await see(page, "Imported brand-voice");
  await press(page, "Delete brand-voice");
  await press(page, "Delete");
  await see(page, "Deleted brand-voice");
});

test("a tool that a command starts", async ({ page, account }) => {
  await page.goto("/studio/tools");
  await see(page, account.tool.name);
  await press(page, "Connect a tool");
  await press(page, "Connect");
  await see(page, "Give the tool a name");
  await see(page, "Add an address that starts with");
  await fill(page, "Name", "Parrot");
  await choose(page, "Runs on its own");
  await choose(page, "Beside the service");
  await press(page, "Connect");
  await see(page, "Add the command that starts it");
  await fill(page, "Command", ECHO.command);
  await fill(page, "Arguments", ECHO.args[0]);
  await press(page, "Add");
  await fill(page, "Environment variables 1 name", "MODE");
  await fill(page, "Environment variables 1 value", "test");
  await press(page, "Connect");
  await noDialog(page);
  await seeWhatItCanDo(page, "Parrot", "Repeat the text back");
  const saved = (await api<{ name: string }[]>(page, "GET", "/mcp-servers/")).find((tool) => tool.name === "Parrot");
  expect(saved).toMatchObject({ mode: "autonomous", transport: "stdio", config_json: { env: { MODE: "••••••••" } } });
});

test("a tool that doesn't answer says so", async ({ page, account, expectErrors }) => {
  expectErrors(/502/);
  await page.goto("/studio/tools");
  await press(page, account.tool.name);
  await choose(page, "At a web address");
  await fill(page, "Address", "http://localhost:9/mcp");
  await press(page, "Save");
  await noDialog(page);
  await seeWhatItCanDo(page, account.tool.name, "It didn't answer.");
});

test("where local tools are off, the form offers only a web address", async ({ page, account }) => {
  await page.route("**/api/proxy/mcp-servers/options", (route) => route.fulfill({ json: { allow_local_tools: false } }));
  await page.goto("/studio/tools");
  await see(page, account.tool.name);
  await press(page, "Connect a tool");
  await see(page, "Turned off here. Whoever runs FustatAI can allow it.");
  await expect(page.getByRole("radio", { name: "Beside the service" })).toBeDisabled();
  await fill(page, "Name", "Invitations");
  await fill(page, "Address", PRACTICE_TOOL);
  await press(page, "Connect");
  await noDialog(page);
  await seeWhatItCanDo(page, "Invitations", "It answered with 1 action");
});

test("two actions with one name are refused, and a prefix solves it", async ({ page, account, expectErrors }) => {
  expectErrors(/40[0-9]/);
  await api(page, "POST", "/mcp-servers/", { name: "Second echo", transport: "stdio", mode: "supervised", config_json: ECHO });
  const add = async () => {
    await page.goto(`/studio/agents/${account.clerk.id}`);
    await press(page, "Add a skill or tool");
    await press(page, "Second echo", "checkbox");
    await press(page, "Done");
    await noDialog(page);
    await press(page, "Save");
  };
  await add();
  await see(page, "Budget Clerk can't have two actions named echo");
  await page.goto("/studio/tools");
  await press(page, "Second echo");
  await fill(page, "Prefix (optional)", "ملف");
  await press(page, "Save");
  await see(page, "Use English letters, digits and underscores");
  await fill(page, "Prefix (optional)", "second");
  await press(page, "Save");
  await noDialog(page);
  await press(page, "Second echo");
  await see(page, "is called second_read_file");
  await page.keyboard.press("Escape");
  await noDialog(page);
  await seeWhatItCanDo(page, "Second echo", "second_echo");
  await add();
  await expect.poll(async () => (await api(page, "GET", `/agents/${account.clerk.id}`)).mcp_servers).toHaveLength(2);
});

test("saved secrets never reach the browser, and a new address asks for them again", async ({ page, account }) => {
  const answers: string[] = [];
  page.on("response", async (response) => {
    if (response.url().includes("/api/")) answers.push(await response.text().catch(() => ""));
  });
  await page.goto("/studio/tools");
  await see(page, account.tool.name);
  await press(page, "Connect a tool");
  await fill(page, "Name", "Private");
  await fill(page, "Address", `${PRACTICE_TOOL}?key=address-secret`);
  await press(page, "Add");
  await fill(page, "Headers 1 name", "Authorization");
  await fill(page, "Headers 1 value", "Bearer header-secret");
  await press(page, "Connect");
  await noDialog(page);
  await press(page, "Private");
  await see(page, "Leave a value empty to keep the saved one.");
  await see(page, "The dots stand for a saved part");
  await expect(control(page, "Headers 1 value", "textbox")).toHaveValue("");
  await fill(page, "Name", "Renamed");
  await press(page, "Save");
  await noDialog(page);
  await seeWhatItCanDo(page, "Renamed", "It answered with 1 action");
  expect(answers.length).toBeGreaterThan(3);
  expect(answers.join()).not.toContain("-secret");

  await press(page, "Renamed");
  await fill(page, "Address", "http://localhost:9/mcp");
  await press(page, "Save");
  await see(page, "Enter the saved values again, because you changed the address.");
});

test("a model moves from practice to a real provider with a key, and keeps it", async ({ page, account }) => {
  await page.goto("/studio/models");
  await see(page, "Used by 4");
  await press(page, account.model.name);
  await pick(page, "Provider", "OpenAI");
  await fill(page, "Model", "a-model");
  await press(page, "Save");
  await see(page, "Enter the key");
  await page.getByLabel("Key", { exact: true }).fill("made-up-key");
  await press(page, "Save");
  await noDialog(page);
  await press(page, account.model.name);
  await see(page, "Leave it empty to keep the saved key.");
  await fill(page, "Address (optional)", "http://localhost:9/v1");
  await see(page, "Needed again, because you changed the provider or the address.");
  await press(page, "Save");
  await see(page, "Enter the key again");
  await fill(page, "Address (optional)", "");
  await fill(page, "Name", "Main model");
  await press(page, "Save");
  await noDialog(page);
  const [saved] = await api<Record<string, unknown>[]>(page, "GET", "/api-keys/");
  expect(saved).toMatchObject({ name: "Main model", provider_name: "openai", key_state: "saved" });
  expect(saved).not.toHaveProperty("secret_key");
});

test("tools and models in use can't be deleted", async ({ page, account, expectErrors }) => {
  expectErrors(/409/);
  await page.goto("/studio/tools");
  await press(page, `More for ${account.tool.name}`);
  await press(page, "Delete", "menuitem");
  await press(page, "Delete");
  await see(page, "An agent still uses this tool");
  await page.goto("/studio/models");
  await press(page, `Delete ${account.model.name}`);
  await press(page, "Delete");
  await see(page, "still runs on this model");
});
