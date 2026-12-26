/** From an empty account to a published agent, with the practice model. */
import { answers, api, control, expect, fill, noDialog, PASSWORD, pick, press, say, see, signUp, test } from "./app";

test("signing up lands on Home with three first steps", async ({ page }) => {
  await page.goto("/home");
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole("link", { name: "Create one" }).click();
  await page.getByLabel("Username").fill(`new_${Date.now().toString(36)}`);
  await page.getByLabel("Password").fill(PASSWORD);
  await press(page, "Create account");
  await expect(page).toHaveURL(/\/home$/);
  await see(page, "Three steps to your first agent");
});

test("signing out and in again, with a wrong password first", async ({ page, account, expectErrors }) => {
  expectErrors(/401/);
  await page.goto("/home");
  await press(page, "Sign out");
  await page.getByLabel("Username").fill(account.username);
  await page.getByLabel("Password").fill("wrong-password");
  await press(page, "Sign in");
  await expect(page.locator(".text-destructive")).toBeVisible();
  await page.getByLabel("Password").fill(PASSWORD);
  await press(page, "Sign in");
  await see(page, "Your agents and teams");
});

test("the model form says what is missing", async ({ page }) => {
  await signUp(page);
  await page.goto("/studio/agents/new");
  await see(page, "Connect a model first");
  await press(page, "Connect a model", "link");
  await see(page, "No models yet");
  await press(page, "Connect a model");
  await press(page, "Connect");
  for (const problem of ["Pick a provider", "Give the connection a name", "Add the model's ID", "Add an endpoint that starts with", "Enter the API key"]) await see(page, problem);
  await pick(page, "Provider", "OpenAI");
  await fill(page, "Name", "Production model");
  await fill(page, "Model ID", "a-model");
  for (const wrong of ["", "not an address"]) {
    await fill(page, "Endpoint", wrong);
    await press(page, "Connect");
    await see(page, "Add an endpoint that starts with");
  }
  await see(page, "Enter the API key");
  expect(await api<unknown[]>(page, "GET", "/api-keys/")).toHaveLength(0);
});

test("a draft, a try and a published agent", async ({ page }) => {
  await signUp(page);
  await page.goto("/studio/models");
  await press(page, "Connect a model");
  await pick(page, "Provider", "Practice, not a real model");
  for (const name of ["Model ID", "Endpoint", "API key"]) await expect(page.getByLabel(name, { exact: true })).toHaveCount(0); // it needs none
  await press(page, "Connect");
  await noDialog(page);
  await see(page, "Practice model");

  await page.goto("/home");
  await expect(page.getByLabel("Done")).toBeVisible();
  await press(page, "Describe", "link");
  await press(page, "Turn meeting notes into actions");
  await press(page, "Write a draft");
  await see(page, "Draft, not saved yet");
  await see(page, "a helper who shows what a draft looks like");
  expect(await api<unknown[]>(page, "GET", "/agents/")).toHaveLength(0);

  await press(page, "Open and try it");
  await expect(page).toHaveURL(/studio\/agents\/[0-9a-f-]{36}/);
  await see(page, "Not published yet");
  await say(page, "Hello there");
  await answers(page, "You said: Hello there");
  await see(page, "Practice model, not a real one");

  await press(page, "Publish");
  const dialog = page.getByRole("dialog");
  await pick(page, "Category", "Communication");
  await dialog.getByRole("button", { name: "Publish" }).click();
  await noDialog(page);
  await see(page, "Practice Draft is published");

  await page.goto("/home");
  await expect(control(page, "Ask Practice Draft. Change who you ask")).toBeVisible();
  await say(page, "Who was there?");
  await expect(page).toHaveURL(/\/hub\/c\/.*threadId=/);
  await answers(page, "You said: Who was there?");
  await expect(page.locator("[data-slot=bubble]")).toHaveCount(1); // sent once

  await page.goto("/home");
  await press(page, "Who was there?", "link");
  await answers(page, "You said: Who was there?");
});

test("a draft that is being changed isn't lost without a question", async ({ page, account }) => {
  await page.goto("/studio/agents/new");
  await fill(page, "What the agent should do", "Write up meetings");
  await press(page, "Write a draft");
  await press(page, "Change something");
  await see(page, "This is a draft");
  let asked = "";
  page.once("dialog", (dialog) => { asked = dialog.type(); void dialog.accept(); });
  await press(page, "Agents", "link");
  await see(page, account.scribe.name);
  expect(asked).toBe("confirm");
  expect(await api<unknown[]>(page, "GET", "/agents/")).toHaveLength(3);
});

test("the default user has samples that answer right after setup", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("button", { name: "demo" })).toHaveCount(0);
  await page.getByLabel("Username").fill("demo");
  await page.getByLabel("Password").fill("demo");
  await press(page, "Sign in");
  await see(page, "Note Taker");
  await see(page, "Office Manager");
  await expect(control(page, "Change password")).toBeVisible();
  await page.goto("/hub");
  await page.getByRole("link", { name: /Note Taker/ }).first().click();
  await say(page, "Use a tool");
  await see(page, "Can I use send invitation?");
  await see(page, "sara@example.com");
  await press(page, "Allow");
  await see(page, "Practice only, nothing was sent.");
});
