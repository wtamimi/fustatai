/** Signing out, passwords and the shared demo account. */
import type { Page } from "@playwright/test";
import { control, expect, noDialog, PASSWORD, press, see, test } from "./app";

async function signIn(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(password);
  await press(page, "Sign in");
  await expect(page).toHaveURL(/\/home$/);
}

test("a new password signs out the other device", async ({ page, account, browser, baseURL, expectErrors }) => {
  expectErrors(/40[0-9]/);
  const other = await (await browser.newContext({ baseURL })).newPage();
  await signIn(other, account.username, PASSWORD);
  await page.goto("/home");
  await press(page, "Change password");
  const dialog = page.getByRole("dialog");
  const [current, next, again] = [0, 1, 2].map((i) => dialog.locator("input[type=password]").nth(i));
  const send = dialog.locator("button[type=submit]");
  await current.fill("wrong-one");
  await next.fill("a-new-password");
  await again.fill("a-new-passwort");
  await send.click();
  await see(page, "The two passwords differ");
  await again.fill("a-new-password");
  await send.click();
  await see(page, "That isn't your current password");
  await current.fill(PASSWORD);
  await send.click();
  await see(page, "Your password is changed");
  await noDialog(page);
  await page.goto("/home");
  await see(page, "Your agents and teams");

  await other.goto("/studio/agents");
  await expect(other).toHaveURL(/\/login\?next=/);
  await signIn(other, account.username, "a-new-password");
  await other.context().close();
});

test("signing out ends the session, also for a copy of its token", async ({ page, account, context }) => {
  await page.goto("/home");
  await see(page, account.scribe.name);
  const token = (await context.cookies()).find((cookie) => cookie.name === "fustat_session")!.value;
  const status = async () => (await fetch("http://127.0.0.1:8100/api/v1/auth/me", { headers: { Authorization: `Bearer ${token}` } })).status;
  expect(await status()).toBe(200);
  await press(page, "Sign out");
  await expect(control(page, "Username", "textbox")).toBeVisible();
  expect(await status()).toBe(401);
});

test("demo visitors sign out one by one", async ({ page, browser, baseURL }) => {
  const second = await (await browser.newContext({ baseURL })).newPage();
  for (const visitor of [page, second]) {
    await visitor.goto("/login");
    await press(visitor, "Continue as demo user");
    await see(visitor, "Shared demo");
  }
  await press(page, "Sign out");
  await expect(control(page, "Username", "textbox")).toBeVisible();
  await second.reload();
  await see(second, "Shared demo");
  await second.context().close();
});
