/** What the browser tests share: a signed-in account with something in it, and short names for common steps. */
import path from "node:path";
import { test as base, expect, type Locator, type Page } from "@playwright/test";

export { expect };

export const PASSWORD = "password123";
/** The practice tool, on the port of the test service. */
export const PRACTICE_TOOL = "http://127.0.0.1:8100/practice/mcp";

const SERVICE_FOLDER = path.resolve(__dirname, "../../orchestrator");
/** A tool server that a command starts. It has one action, echo. */
export const ECHO = {
  command: path.join(SERVICE_FOLDER, ".venv/bin/python"),
  args: [path.join(SERVICE_FOLDER, "tests/mcp_echo_server.py")],
};

type Row = { id: string; name: string } & Record<string, unknown>;

export interface Account {
  username: string;
  model: Row;
  /** Echo, which asks first. */
  tool: Row;
  skill: Row;
  /** Two agents that write documents and can use Echo. */
  scribe: Row;
  clerk: Row;
  /** A deep agent with the scribe as its helper. */
  deep: Row;
  /** A team of the scribe and the clerk. */
  team: Row;
}

/** Calls the service as the person who is signed in on this page. */
export async function api<T = Row>(page: Page, method: string, address: string, data?: unknown): Promise<T> {
  const response = await page.request.fetch(`/api/proxy${address}`, { method, data });
  expect(response.ok(), `${method} ${address}: ${response.status()} ${await response.text()}`).toBeTruthy();
  return response.json();
}

let accounts = 0;

export async function signUp(page: Page): Promise<string> {
  const username = `t_${process.pid}_${Date.now().toString(36)}_${++accounts}`;
  const response = await page.request.post("/api/session/signup", { data: { username, password: PASSWORD } });
  expect(response.ok(), await response.text()).toBeTruthy();
  return username;
}

export function newAgent(page: Page, model: Row, name: string, more: Record<string, unknown> = {}) {
  return api(page, "POST", "/agents/", {
    name, description: `${name} for the checks`, role: "a careful tester", task: "to check the app", instructions: "1. Answer briefly.",
    agent_type: "standard", settings: { documents: true }, publish_as_app: true, app_type: "Productivity",
    api_key_id: model.id, mcp_servers: [], skills: [], sub_agents: [], ...more,
  });
}

export function newTeam(page: Page, model: Row, name: string, agents: Row[]) {
  return api(page, "POST", "/orchestrators/", {
    name, description: "Runs the launch", instructions: "Ask the right agent.", publish_as_app: true, app_type: "Marketing",
    api_key_id: model.id, agents: agents.map((agent) => ({ agent_id: agent.id })), skills: [],
  });
}

/** An embedding model that matches words, so it needs no download. */
export const newEmbeddings = (page: Page) =>
  api(page, "POST", "/api-keys/", { name: "Test embeddings", kind: "embedding", provider_name: "practice", model_name: "practice" });

async function newAccount(page: Page): Promise<Account> {
  const username = await signUp(page);
  const model = await api(page, "POST", "/api-keys/", { name: "Test model", provider_name: "practice", model_name: "practice" });
  const tool = await api(page, "POST", "/mcp-servers/", { name: "Echo", description: "Repeats text back", transport: "stdio", mode: "supervised", config_json: ECHO });
  const skill = await api(page, "POST", "/skills/", { name: "meeting-notes", description: "Writes up meetings", content: "# Notes\nWrite them up.", files: {} });
  const tools = { mcp_servers: [{ mcp_server_id: tool.id }] };
  const scribe = await newAgent(page, model, "Meeting Scribe", { ...tools, icon: "copper-petals" });
  const clerk = await newAgent(page, model, "Budget Clerk", { ...tools, icon: "cobalt-star" });
  const deep = await newAgent(page, model, "Research Lead", { ...tools, icon: "aubergine-compass", agent_type: "deep", settings: {}, sub_agents: [{ sub_agent_id: scribe.id }] });
  const team = await newTeam(page, model, "Launch Team", [scribe, clerk]);
  return { username, model, tool, skill, scribe, clerk, deep, team };
}

interface Fixtures {
  /** Signed in on `page`, with a model, a tool, a skill, agents and a team. */
  account: Account;
  /** Errors in the browser fail a test, except the ones it expects. */
  expectErrors: (...patterns: RegExp[]) => void;
}

/** Collects errors in the console, uncaught errors and failed requests. */
function collectErrors(page: Page, found: string[]) {
  page.on("console", (message) => message.type() === "error" && found.push(`console: ${message.text()}`));
  page.on("pageerror", (error) => found.push(`uncaught: ${error}`));
  page.on("response", (response) => response.status() >= 400 && found.push(`${response.status()}: ${response.url()}`));
}

export const test = base.extend<Fixtures>({
  account: async ({ page }, provide) => provide(await newAccount(page)),
  expectErrors: [async ({ page }, provide) => {
    const found: string[] = [];
    const expected: RegExp[] = [];
    collectErrors(page, found);
    await provide((...patterns) => void expected.push(...patterns));
    expect(found.filter((text) => !expected.some((pattern) => pattern.test(text))), "errors in the browser").toEqual([]);
  }, { auto: true }],
});

// Short names for what nearly every test does. Names of controls are exact, the way a screen reader says them.

export const control = (page: Page, name: string, role: Parameters<Page["getByRole"]>[0] = "button") => page.getByRole(role, { name, exact: true });

export const press = (page: Page, name: string, role?: Parameters<Page["getByRole"]>[0]) => control(page, name, role).first().click();

/** Waits until the text is on the page. */
export const see = (page: Page, text: string | RegExp) => expect(page.locator("body")).toContainText(text, { useInnerText: true });

export const gone = (page: Page, text: string | RegExp) => expect(page.locator("body")).not.toContainText(text, { useInnerText: true });

export const fill = (page: Page, name: string, text: string) => control(page, name, "textbox").fill(text);

export async function pick(page: Page, name: string, option: string) {
  await press(page, name, "combobox");
  await press(page, option, "option");
}

export const noDialog = (page: Page) => expect(page.locator("[role=dialog], [role=alertdialog]")).toHaveCount(0);

export async function openChat(page: Page, assistant: Row) {
  await page.goto(`/hub/c/${assistant.id}`);
  await expect(control(page, "Message", "textbox")).toBeVisible();
}

export async function say(page: Page, text: string) {
  const message = control(page, "Message", "textbox");
  await message.fill(text);
  await expect(control(page, "Send")).toBeEnabled(); // not while an answer is being written
  await message.press("Enter");
}

/** Waits for this text and for the end of the answer: leaving the page earlier stops the agent. */
export async function answers(page: Page, text: string) {
  await see(page, text);
  await expect(control(page, "Send")).toBeVisible();
}

/** The requests that wait for an answer in the open chat. */
export const requests = (page: Page): Locator => page.getByTestId("approval");
