/** The chat and the documents beside it. */
import { readFile } from "node:fs/promises";
import { answers, control, expect, fill, gone, noDialog, openChat, press, say, see, test } from "./app";

test("a report opens beside the chat, and its versions can be compared", async ({ page, account }) => {
  await openChat(page, account.scribe);
  await say(page, "Write a report");
  await expect(control(page, "practice-report.md", "region")).toContainText("Alexandria");
  await press(page, "Source", "radio");
  await see(page, "| Cairo | 120 |");
  await press(page, "Read", "radio");
  await say(page, "Now revise it");
  await see(page, "Version 2 of 2");
  await see(page, "Checked again in March.");
  await press(page, "Earlier version");
  await see(page, "Version 1 of 2");
  await gone(page, "Checked again in March.");
  const download = page.waitForEvent("download");
  await press(page, "Download");
  expect(await readFile(await (await download).path(), "utf8")).toMatch(/^# Practice report/);
});

test("a table opens as a table, and the panel lists every document", async ({ page, account }) => {
  await openChat(page, account.scribe);
  await say(page, "Make a table");
  await expect(page.getByRole("cell", { name: "Budget, final" })).toBeVisible();
  await say(page, "Write a report");
  await expect(control(page, "practice-report.md", "region")).toBeVisible();
  await press(page, "Close the document");
  await see(page, "2 documents");
  await control(page, "Documents", "region").getByRole("button", { name: "practice-table.csv" }).click();
  await expect(control(page, "practice-table.csv", "region")).toBeVisible();
});

test("a web page from an agent is sealed off from the app and the network", async ({ page, account, expectErrors }) => {
  expectErrors(/Content Security Policy|violates|Refused|blocked|frame|ERR_/i);
  await openChat(page, account.scribe);
  await say(page, "Build a page");
  await expect(control(page, "practice-page.html", "region")).toBeVisible();
  await expect(page.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
  const frame = page.frameLocator("iframe");
  await expect(frame.locator("#result")).toHaveText("cookies blocked, app blocked, storage blocked, network blocked");
  await frame.getByRole("button", { name: "Count" }).click();
  await expect(frame.getByRole("button")).toHaveText("Count 1"); // its scripts do run

  const left: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/leak")) left.push(request.url()); });
  await frame.locator("body").evaluate(() => { location.href = "http://localhost:8100/leak?x=secret"; });
  await page.waitForTimeout(1000);
  expect(left).toEqual([]);
  await expect(control(page, "Message", "textbox")).toBeVisible();
});

test("a team's agent can write a document too", async ({ page, account }) => {
  await openChat(page, account.team);
  await say(page, "Meeting Scribe, write a report");
  await expect(control(page, "practice-report.md", "region")).toContainText("Alexandria");
  await see(page, "Asked Meeting Scribe");
  await press(page, "Close the document");
  await see(page, "Working with");
});

test("editing a message and asking again keep the earlier version", async ({ page, account }) => {
  await openChat(page, account.scribe);
  await say(page, "First question");
  await answers(page, "You said: First question");
  await press(page, "Edit your message");
  await fill(page, "Edit your message", "Better question");
  await press(page, "Send again");
  await answers(page, "You said: Better question");
  await gone(page, "You said: First question");
  await see(page, "2 of 2");
  await press(page, "Earlier version");
  await answers(page, "You said: First question");
  await press(page, "Later version");
  await answers(page, "You said: Better question");
  await press(page, "Write it again");
  await expect(page.getByText("2 of 2")).toHaveCount(2);
});

test("a long answer can be stopped, and an error doesn't end the chat", async ({ page, account, expectErrors }) => {
  expectErrors(/as you asked|Error/i);
  await openChat(page, account.scribe);
  await say(page, "Talk slowly");
  await see(page, "This is a long answer.");
  await press(page, "Stop");
  await expect(control(page, "Send")).toBeVisible();
  await say(page, "Short please");
  await answers(page, "You said: Short please");
  await say(page, "Please fail");
  await see(page, "The agent couldn't finish.");
  await press(page, "Dismiss");
  await say(page, "Are you back?");
  await answers(page, "You said: Are you back?");
});

test("an image and a PDF can be attached, and stay when the message is edited", async ({ page, account }) => {
  const image = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await openChat(page, account.scribe);
  await page.locator("input[type=file]").setInputFiles([
    { name: "dot.png", mimeType: "image/png", buffer: image },
    { name: "tender.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") },
  ]);
  await see(page, "tender.pdf");
  await press(page, "Remove dot.png");
  await gone(page, "dot.png");
  await say(page, "Read this");
  await answers(page, "You said: Read this");
  await press(page, "Edit your message");
  await fill(page, "Edit your message", "Read this twice");
  await press(page, "Send again");
  await answers(page, "You said: Read this twice");
  await see(page, "tender.pdf");
});

test("earlier chats can be opened, searched and deleted", async ({ page, account }) => {
  await openChat(page, account.scribe);
  await say(page, "First question");
  await answers(page, "You said: First question");
  await press(page, "New chat");
  await gone(page, "You said: First question");
  await press(page, "Show earlier chats");
  await control(page, "Earlier chats", "complementary").getByRole("button", { name: /First question/ }).first().click();
  await answers(page, "You said: First question");

  await page.goto("/hub");
  await see(page, "Earlier chats");
  await fill(page, "Search chats", "First");
  await press(page, "Delete the chat First question");
  await press(page, "Delete");
  await noDialog(page);
  await expect(page.getByRole("link", { name: /First question/ })).toHaveCount(0);
});
