/**
 * Every page, in light and dark, on a computer and a phone: text is readable (contrast 4.5), controls have a name,
 * and nothing is wider than the screen, also with long names and Arabic text.
 */
import type { Page } from "@playwright/test";
import { type Account, answers, api, control, expect, fill, newAgent, newEmbeddings, newTeam, noDialog, press, say, see, test } from "./app";

const SCREENS = {
  computer: { viewport: { width: 1440, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};

/** Runs in the page: everything a person couldn't read, reach or name. */
function findProblems(): string[] {
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  type Color = [number, number, number, number];
  const read = (css: string): Color => {
    canvas.clearRect(0, 0, 1, 1);
    canvas.fillStyle = css;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const over = (top: Color, below: Color): Color => [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])).concat(1) as Color;
  const light = (color: Color) => {
    const [r, g, b] = color.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const problems = new Set<string>();
  for (const element of document.querySelectorAll<HTMLElement>("body *")) {
    const hasText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
    if (!hasText || !element.checkVisibility({ opacityProperty: true }) || element.closest("[disabled], .sr-only, svg, style, script, [class*=opacity-50]")) continue;
    const box = element.getBoundingClientRect();
    if (box.width < 2 || box.right < 0 || box.left > innerWidth) continue;
    const parents: Element[] = [];
    for (let parent: Element | null = element; parent; parent = parent.parentElement) parents.unshift(parent);
    const background = parents.reduce<Color>((below, parent) => over(read(getComputedStyle(parent).backgroundColor), below), [255, 255, 255, 1]);
    const [a, b] = [light(over(read(getComputedStyle(element).color), background)), light(background)];
    const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const text = element.textContent!.trim().slice(0, 40);
    if (contrast < 4.5 && text !== "React Flow") problems.add(`contrast ${contrast.toFixed(1)}: ${text}`);
  }
  for (const element of document.querySelectorAll<HTMLElement>("button, a[href], input:not([type=hidden]), textarea, [role=button]")) {
    const named = element.innerText?.trim() || element.ariaLabel || element.title || (element as HTMLInputElement).labels?.length
      || element.getAttribute("aria-labelledby") || element.closest("label");
    if (element.checkVisibility() && !named) problems.add(`no name: ${element.outerHTML.slice(0, 120)}`);
  }
  const extra = document.documentElement.scrollWidth - innerWidth;
  if (extra > 0) problems.add(`${extra}px wider than the screen`);
  for (const element of document.querySelectorAll<HTMLElement>("main, main *, [role=dialog], [role=dialog] *")) {
    const style = getComputedStyle(element);
    if (element.scrollWidth > element.clientWidth + 1 && ["auto", "scroll"].includes(style.overflowX) && style.overflowY !== "hidden"
      && !element.closest(".react-flow, pre, table") && !element.className.includes("overflow-x-auto")) {
      problems.add(`scrolls sideways: ${element.tagName}.${element.className.slice(0, 60)}`);
    }
  }
  return [...problems];
}

async function check(page: Page, what: string) {
  for (const theme of ["light", "dark"]) {
    // The switch itself is in a closed menu on phones, so it is pressed from here.
    await page.evaluate((wanted) => {
      if (document.documentElement.classList.contains("dark") !== (wanted === "dark")) {
        document.querySelector<HTMLElement>("button[role=switch][aria-label='Dark mode']")!.click();
      }
    }, theme);
    await page.waitForTimeout(300); // colors fade
    expect.soft(await page.evaluate(findProblems), `${what}, ${theme}`).toEqual([]);
  }
}

async function visit(page: Page, address: string, shows: string | RegExp) {
  await page.goto(address);
  await see(page, shows);
  await check(page, address);
}

/** Makes the account harder on the pages: long names, one endless word and Arabic. */
async function addLongNames(page: Page, account: Account) {
  const long = "Supercalifragilistic International Procurement and Tender Response Coordination Analyst for the Gulf Region";
  const word = `https://example.com/${"averylongaddress".repeat(12)}`;
  const tools = { mcp_servers: [{ mcp_server_id: account.tool.id }] };
  const big = await newAgent(page, account.model, long, { ...tools, description: `${word} ${long}` });
  const arabic = await newAgent(page, account.model, "محلل المناقصات", { description: "يقرأ المناقصات ويلخص المتطلبات" });
  await newTeam(page, account.model, long.slice(0, 98), [big, arabic, account.scribe]);
  await api(page, "POST", "/skills/", { name: `${"a-".repeat(30)}z`, description: word, content: "x", files: {} });
  return { big, arabic, word };
}

for (const [screen, use] of Object.entries(SCREENS)) {
  test.describe(screen, () => {
    test.use(use);

    test("chats, approvals and documents", async ({ page, account }) => {
      const { big, arabic, word } = await addLongNames(page, account);
      await page.goto(`/hub/c/${big.id}`);
      await say(page, `${word} please echo`);
      await expect(control(page, "Allow")).toBeVisible();
      await check(page, "an approval");
      await press(page, "Edit request");
      await check(page, "an edited request");
      await page.goto(`/hub/c/${arabic.id}`);
      await say(page, "اكتب تقرير report من فضلك");
      await answers(page, "Done. I got back");
      await check(page, "a chat in Arabic");
      if (screen === "phone") await press(page, "Open practice-report.md");
      await see(page, "Alexandria");
      await check(page, "a document");
      await page.goto(`/hub/c/${account.deep.id}`);
      await say(page, "Use a tool and look into it");
      await expect(control(page, "Allow")).toBeVisible();
      await check(page, "a plan");
      await visit(page, "/home", "Waiting for you");
      await visit(page, "/hub", "Earlier chats");
    });

    test("the Studio", async ({ page, account }) => {
      const { big } = await addLongNames(page, account);
      await visit(page, "/studio/agents", "Meeting Scribe");
      await page.goto("/studio/agents/new");
      await control(page, "What the agent should do", "textbox").fill("Write up meetings");
      await press(page, "Write a draft");
      await see(page, "Draft, not saved yet");
      await check(page, "a draft");
      await visit(page, `/studio/agents/${big.id}`, "Supercalifragilistic");
      await press(page, "Change icon");
      await check(page, "the icons");
      await page.keyboard.press("Escape");
      await noDialog(page);
      await visit(page, "/studio/teams", "Launch Team");
      await visit(page, `/studio/teams/${account.team.id}`, "Launch Team");
      await visit(page, "/studio/skills", "meeting-notes");
      await visit(page, `/studio/skills/${account.skill.id}`, "Supporting files");
      await visit(page, "/studio/tools", "Echo");
      await press(page, "Connect a tool");
      await check(page, "the tool form");
      await visit(page, "/studio/models", "Test model");
      await press(page, "Connect a model");
      await press(page, "Provider", "combobox");
      await press(page, "OpenAI", "option");
      await check(page, "the model form");
      await page.keyboard.press("Escape");
      await noDialog(page);
      for (const what of ["agents", "teams", "skills", "tools", "models"]) {
        await page.goto(`/studio/${what}`);
        await press(page, "List", "radio");
        await visit(page, `/studio/${what}`, /Meeting Scribe|Launch Team|meeting-notes|Echo|Test model/);
      }
      await page.goto(`/studio/teams/${account.team.id}`);
      await press(page, "Try the team");
      await check(page, "trying a team");
    });

    test("knowledge and its sources", async ({ page, account, expectErrors }) => {
      expectErrors(/400/); // a spreadsheet is refused
      const model = await newEmbeddings(page);
      const word = "averylongword".repeat(12);
      const knowledge = await api(page, "POST", "/knowledge-bases/", { name: `Company policies ${word}`.slice(0, 100), description: `${word} سياسة الإجازات`, api_key_id: model.id });
      const agent = await newAgent(page, account.model, "Policy Clerk", { knowledge_bases: [{ knowledge_base_id: knowledge.id }] });
      await page.goto(`/studio/knowledge/${knowledge.id}`);
      await check(page, "an empty knowledge base");
      await page.getByLabel("Files to add").setInputFiles([
        { name: `${word}.md`, mimeType: "text/markdown", buffer: Buffer.from(`# Leave\n\nThirty days of leave a year. ${word}`) },
        { name: "سياسة الإجازات.txt", mimeType: "text/plain", buffer: Buffer.from("يحق للموظف إجازة سنوية مدتها ثلاثون يوما. leave") },
        { name: `${word}.xlsx`, mimeType: "text/plain", buffer: Buffer.from("x") },
      ]);
      await api(page, "POST", `/knowledge-bases/${knowledge.id}/pages`, { url: `http://127.0.0.1:9/${word}` });
      await see(page, "wasn't added");
      await see(page, "Try again");
      await expect(page.getByRole("list", { name: "Documents" })).not.toContainText(/Waiting|Reading/);
      await check(page, "documents");
      if (screen === "phone") await press(page, "Try a search", "radio");
      await fill(page, "A question your documents answer", "leave");
      await press(page, "Search");
      await see(page, "The closest passages");
      await check(page, "a search");
      await visit(page, "/studio/knowledge", "Company policies");
      await press(page, "List", "radio");
      await visit(page, "/studio/knowledge", "1 failed");
      await press(page, "New knowledge base");
      await check(page, "the knowledge form");
      await press(page, "Connect another");
      await check(page, "the embedding model form");
      await page.goto(`/studio/agents/${agent.id}`);
      await press(page, "Add a skill, tool or knowledge");
      await check(page, "what an agent can use");
      await page.goto(`/hub/c/${agent.id}`);
      await say(page, "Search for leave");
      await expect(page.getByRole("region", { name: "Sources" })).toBeVisible();
      await check(page, "sources");
      await page.getByRole("region", { name: "Sources" }).getByRole("button").first().click();
      await check(page, "a source");
    });
  });
}

test("light or dark is remembered", async ({ page, account }) => {
  await page.goto("/home");
  await see(page, account.scribe.name);
  await press(page, "Dark mode", "switch");
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("Arabic reads from right to left", async ({ page, account }) => {
  const skill = await api(page, "POST", "/skills/", { name: "arabic-style", description: "أسلوب الكتابة", content: "# أسلوب الكتابة\n\nاكتب بجمل قصيرة وواضحة.", files: {} });
  await page.goto(`/studio/skills/${skill.id}`);
  await press(page, "Preview", "tab");
  await expect(page.locator(".prose").first()).toHaveCSS("direction", "rtl");
  expect(account.username).toBeTruthy();
});

test.describe("phone menu", () => {
  test.use(SCREENS.phone);
  test("More opens the whole menu", async ({ page, account }) => {
    await page.goto("/home");
    await see(page, account.scribe.name);
    await press(page, "More");
    await press(page, "Teams", "link");
    await expect(page).toHaveURL(/\/studio\/teams$/);
    await noDialog(page);
  });
});
