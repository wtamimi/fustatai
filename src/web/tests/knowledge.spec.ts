/** Knowledge bases: documents and web pages go in, agents search them, and the chat shows where an answer came from. */
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Page } from "@playwright/test";
import { answers, api, control, expect, fill, newAgent, newEmbeddings, newTeam, noDialog, openChat, pick, press, say, see, test } from "./app";

const POLICY = "# Leave\n\nEveryone has thirty days of leave a year.\n\n# Travel\n\nTrains are booked by the office in Giza.";

const file = (name: string, text = POLICY) => ({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
const addFiles = (page: Page, ...files: ReturnType<typeof file>[]) => page.getByLabel("Files to add").setInputFiles(files);
const row = (page: Page, name: string) => page.getByRole("list", { name: "Documents" }).getByRole("listitem").filter({ hasText: name });

async function newKnowledge(page: Page, name = "Company policies") {
  const model = await newEmbeddings(page);
  return api(page, "POST", "/knowledge-bases/", { name, description: "Leave and travel", api_key_id: model.id });
}

/** Adds a file and waits until it is read. */
async function addAndRead(page: Page, id: string, name = "policy.md", text = POLICY) {
  await page.goto(`/studio/knowledge/${id}`);
  await addFiles(page, file(name, text));
  await expect(row(page, name)).toContainText("passage");
}

test("make a knowledge base, from the embedding model to a search", async ({ page, account, expectErrors }) => {
  expectErrors(/400/); // the empty file
  await page.goto("/studio/skills");
  await see(page, account.skill.name);
  await press(page, "Knowledge", "link");
  await see(page, "No knowledge yet");
  await press(page, "New knowledge base");
  await press(page, "Create");
  await see(page, "Give it a name");
  await see(page, "Pick an embedding model");
  await fill(page, "Name", "Company policies");
  await fill(page, "What it is about", "Leave and travel");

  await press(page, "Connect an embedding model");
  await see(page, "ollama pull embeddinggemma");
  await press(page, "Provider", "combobox");
  await expect(control(page, "Anthropic", "option")).toHaveCount(0);
  await press(page, "Practice, not a real model", "option");
  await press(page, "Connect");
  await see(page, "Practice embeddings is connected");
  await expect(control(page, "Embedding model", "combobox")).toContainText("Practice embeddings");
  await press(page, "Create");
  await expect(page).toHaveURL(/knowledge\/[0-9a-f-]{36}/);
  await noDialog(page);

  await expect(control(page, "A question your documents answer", "textbox")).toBeDisabled();
  await addFiles(page, file("policy.md"), file("empty.txt", " "), file("trips.txt", "The spring trip goes to Fayoum."));
  await expect(row(page, "policy.md")).toContainText("passage");
  await expect(row(page, "trips.txt")).toContainText("passage");
  await see(page, "empty.txt wasn't added.");
  await press(page, "Dismiss");
  await fill(page, "A question your documents answer", "Who books trains?");
  await press(page, "Search");
  await expect(page.getByRole("region", { name: "Passages found" }).getByRole("article").first()).toContainText("the office in Giza");

  // Its model is fixed now.
  await press(page, "Edit");
  await expect(control(page, "Embedding model", "combobox")).toBeDisabled();
  await fill(page, "Name", "Handbook");
  await press(page, "Save");
  await noDialog(page);
  await expect(page.getByRole("heading", { name: "Handbook" })).toBeVisible();
  await page.goto("/studio/knowledge");
  await see(page, "2 documents");
  await see(page, "Not used yet");
  await press(page, "Delete Handbook");
  await press(page, "Delete");
  await see(page, "Deleted Handbook");
  await see(page, "No knowledge yet");
});

test("a file can be dropped, replaced and deleted", async ({ page, account }) => {
  expect(account.username).toBeTruthy();
  const knowledge = await newKnowledge(page);
  await page.goto(`/studio/knowledge/${knowledge.id}`);
  await see(page, "Drop files here");
  const dropped = await page.evaluateHandle((text) => {
    const data = new DataTransfer();
    data.items.add(new File([text], "policy.md", { type: "text/markdown" }));
    return data;
  }, POLICY);
  await page.getByText("Drop files here").dispatchEvent("drop", { dataTransfer: dropped });
  await expect(row(page, "policy.md")).toContainText("passage");

  await addFiles(page, file("policy.md", "Everyone has forty days of leave."));
  await see(page, "Replace policy.md?");
  await press(page, "Keep the old");
  await noDialog(page);
  await addFiles(page, file("policy.md", "Everyone has forty days of leave."));
  await press(page, "Replace");
  await expect(row(page, "policy.md")).toContainText("1 passage");
  await fill(page, "A question your documents answer", "days of leave");
  await press(page, "Search");
  await see(page, "forty days");

  await press(page, "More for policy.md");
  await press(page, "Delete", "menuitem");
  await press(page, "Delete");
  await see(page, "Deleted policy.md");
  await expect(row(page, "policy.md")).toHaveCount(0);
});

test("a large file gets through", async ({ page, account }) => {
  expect(account.username).toBeTruthy();
  const knowledge = await newKnowledge(page);
  await page.goto(`/studio/knowledge/${knowledge.id}`);
  // Over the 10 MB that Next.js allows elsewhere. Almost all of it is spaces, so there is little to read.
  await addFiles(page, file("large.txt", `The archive is in Tanta.${" ".repeat(15_000_000)}`));
  await expect(row(page, "large.txt")).toContainText("15.0 MB");
});

test.describe("web pages", () => {
  let server: Server;
  let site: string;
  let hours: string | null = null;
  const article = (text: string) => `<html><head><title>Opening hours</title></head><body><nav>Menu</nav><article><h1>Opening hours</h1>
    <p>${text}</p><p>On Friday it opens after the noon prayer, at two.</p><p>Tickets are sold at the gate and cost less for students.</p></article></body></html>`;

  test.beforeAll(async () => {
    server = createServer((_, response) => {
      response.writeHead(hours ? 200 : 404, { "Content-Type": "text/html; charset=utf-8" }).end(hours ?? "");
    });
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    site = `http://127.0.0.1:${(server.address() as AddressInfo).port}/hours`;
  });
  test.afterAll(() => void server.close());

  test("added, read again and refreshed", async ({ page, account, expectErrors }) => {
    expectErrors(/40[09]/);
    expect(account.username).toBeTruthy();
    const knowledge = await newKnowledge(page);
    await page.goto(`/studio/knowledge/${knowledge.id}`);
    await press(page, "Add a web page");
    await press(page, "Add");
    await see(page, "Paste the address of the page");
    await fill(page, "Address", "museum hours");
    await press(page, "Add");
    await see(page, "http");
    await fill(page, "Address", site);
    await press(page, "Add");
    await noDialog(page);
    await see(page, "The site has no page at this address.");

    hours = article("The museum opens at nine in the morning on every day but Friday.");
    await press(page, "Try again");
    await expect(row(page, "Opening hours")).toContainText("read ");
    await fill(page, "A question your documents answer", "When does the museum open?");
    await press(page, "Search");
    await see(page, "opens at nine");

    hours = article("The museum now opens at eight in the morning on every day but Friday.");
    await press(page, "More for Opening hours");
    await expect(control(page, "Open the page", "menuitem")).toHaveAttribute("href", site);
    await press(page, "Refresh", "menuitem");
    await expect(row(page, "Opening hours")).toContainText("read ");
    await press(page, "Search");
    await see(page, "opens at eight");

    hours = null;
    await press(page, "More for Opening hours");
    await press(page, "Refresh", "menuitem");
    await see(page, "Still has what it read before.");
  });
});

test("an agent answers from it, with its sources", async ({ page, account }) => {
  const knowledge = await newKnowledge(page);
  await addAndRead(page, knowledge.id);
  await page.goto(`/studio/agents/${account.scribe.id}`);
  await press(page, "Add a skill, tool or knowledge");
  await press(page, "Company policies", "checkbox");
  await press(page, "Done");
  await see(page, "Knowledge, searched when needed");
  await press(page, "Save");
  await see(page, "Saved");
  await page.goto(`/studio/knowledge/${knowledge.id}`);
  await see(page, "Used by Meeting Scribe.");

  await openChat(page, account.scribe);
  await say(page, "Search for the days of leave");
  await answers(page, "thirty days");
  await see(page, "Searched Company policies: Search for the days of leave");
  const sources = page.getByRole("region", { name: "Sources" });
  await sources.getByRole("button", { name: "policy.md" }).click();
  await see(page, "What the agent was given from Company policies, read ");
  await expect(page.getByRole("dialog").getByRole("article").first()).toContainText("Everyone has thirty days of leave a year.");
  await page.keyboard.press("Escape");
  await noDialog(page);
  await page.reload();
  await expect(sources).toBeVisible();
  await say(page, "Thanks");
  await answers(page, "Thanks");
  await expect(sources).toHaveCount(1); // under the answer it belongs to, not under the next one
});

test("a team shows what its agent found, and the lead takes no knowledge", async ({ page, account }) => {
  const knowledge = await newKnowledge(page);
  await addAndRead(page, knowledge.id);
  await page.goto(`/studio/teams/${account.team.id}`);
  const item = page.getByRole("complementary", { name: "Things to add" }).getByRole("button", { name: "Company policies" });
  await item.click();
  await see(page, "Knowledge goes on an agent");
  await item.dragTo(page.locator(".react-flow__node", { hasText: "Budget Clerk" }));
  await expect(page.locator(".react-flow__node", { hasText: "Budget Clerk" })).toContainText("Company policies");
  await press(page, "Save");
  await see(page, "1 agent was changed too.");
  const clerk = await api<{ knowledge_bases: unknown[] }>(page, "GET", `/agents/${account.clerk.id}`);
  expect(clerk.knowledge_bases).toHaveLength(1);

  const team = await newTeam(page, account.model, "Desk", [account.clerk]);
  await openChat(page, team);
  await say(page, "Ask an agent to search for the days of leave");
  await expect(page.getByRole("region", { name: "Sources" }).getByRole("button", { name: "policy.md" })).toBeVisible();
});

test("embedding models and chat models stay apart", async ({ page, account }) => {
  await newEmbeddings(page);
  await page.goto("/studio/models");
  await see(page, "For knowledge");
  await press(page, "Connect a model");
  await press(page, "For knowledge", "radio");
  await expect(control(page, "Model ID", "textbox")).toHaveValue("embeddinggemma");
  await pick(page, "Provider", "OpenAI");
  await see(page, "is sent to this provider");
  await expect(control(page, "text-embedding-3-small")).toBeVisible();
  await press(page, "For agents", "radio");
  await expect(control(page, "Model ID", "textbox")).toHaveValue("");
  await press(page, "Cancel");
  await noDialog(page);
  await page.goto(`/studio/agents/${account.scribe.id}`);
  await press(page, "Model", "combobox");
  await expect(page.getByRole("option")).toHaveText(["Test model, practice"]);
});

test("an agent keeps its knowledge when something else is saved", async ({ page, account }) => {
  const knowledge = await newKnowledge(page);
  const agent = await newAgent(page, account.model, "Reader", { knowledge_bases: [{ knowledge_base_id: knowledge.id }] });
  await page.goto(`/studio/agents/${agent.id}`);
  await fill(page, "Name", "Reader two");
  await press(page, "Save");
  await see(page, "Saved");
  expect((await api<{ knowledge_bases: unknown[] }>(page, "GET", `/agents/${agent.id}`)).knowledge_bases).toHaveLength(1);
});
