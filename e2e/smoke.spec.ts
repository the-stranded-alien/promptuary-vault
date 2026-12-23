import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const DATA = { version: 1, favourites: ["prompts/coding/debug"], notes: { "prompts/coding/debug": { text: "Mine", updated: 10 } }, vars: {}, recent: [] };

const THEMES = [
  { name: "light", prefs: { theme: "light", highContrast: false } },
  { name: "dark", prefs: { theme: "dark", highContrast: false } },
  { name: "light high contrast", prefs: { theme: "light", highContrast: true } },
  { name: "dark high contrast", prefs: { theme: "dark", highContrast: true } },
];
const PAGES = ["/", "/bundles/", "/bundles/ship-a-feature/", "/bundles/set-up-claude-code/", "/prompts/", "/prompts/coding/", "/prompts/coding/debug/", "/commands/", "/commands/claude-duet/guide/", "/commands/github-copilot/guide/", "/commands/compare/where-files-live/", "/commands/claude-code-commands/slash-commands/", "/favourites/", "/mine/", "/mine/entry/?id=00000000-0000-4000-8000-000000000000&new=skill"];

async function axe(page: Page) {
  await page.waitForTimeout(450); // let entrance animations settle
  const result = await new AxeBuilder({ page }).analyze();
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
}

for (const theme of THEMES) {
  test(`no axe violations, console errors or unmapped icon colours (${theme.name})`, async ({ page }) => {
    test.setTimeout(120_000); // every page, each checked by axe
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript((p) => localStorage.setItem("ai-vault-prefs", JSON.stringify(p)), theme.prefs);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator("main h1").first()).toBeAttached();
      expect(await axe(page), `${path} (${theme.name})`).toEqual([]);
      const unmapped = await page.evaluate(() => [...document.querySelectorAll(".ip *")].some((el) => {
        const s = getComputedStyle(el);
        return /rgb\(10, 11, [1-4]\)/.test(s.fill + s.stroke);
      }));
      expect(unmapped, `${path}: IconPark slot colour left unmapped`).toBe(false);
    }
    expect(errors).toEqual([]);
  });
}

test("search, fill in a blank, copy, favourite and keep it after reload", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.waitForLoadState("networkidle"); // shortcuts attach once the page has hydrated
  await page.keyboard.press("ControlOrMeta+k");
  const box = page.getByRole("combobox", { name: "Search the vault" });
  await box.fill("debug assistant");
  await expect(page.getByRole("option").first()).toContainText("Debug Assistant");
  expect(await axe(page)).toEqual([]);
  await box.press("Enter");
  await expect(page).toHaveURL(/\/prompts\/coding\/debug\/$/);

  await page.getByRole("textbox", { name: /^Error message/ }).first().fill("TypeError: x is undefined");
  await page.getByRole("button", { name: /^Copy/ }).first().click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("TypeError: x is undefined");
  await expect(page.getByRole("status").first()).toContainText("1 blank is still to fill");

  await page.getByRole("button", { name: /Add “Debug Assistant” to favourites/ }).click();
  await page.getByRole("textbox", { name: /Your notes on Debug Assistant/ }).fill("Use with the stack trace.");
  await page.reload();
  await expect(page.getByRole("button", { name: /Remove “Debug Assistant” from favourites/ })).toBeVisible();
  await expect(page.getByRole("textbox", { name: /Your notes on Debug Assistant/ })).toHaveValue("Use with the stack trace.");
  await expect(page.getByRole("textbox", { name: /^Error message/ }).first()).toHaveValue("TypeError: x is undefined");

  await page.goto("/favourites/");
  await expect(page.getByRole("heading", { name: "Debug Assistant" }).first()).toBeVisible();
});

test("home: search and filters narrow the list, stay in the address, and clear", async ({ page }) => {
  await page.goto("/");
  await page.evaluate((d) => localStorage.setItem("ai-vault-data", JSON.stringify(d)), DATA);
  await page.reload();
  await page.waitForLoadState("networkidle");
  const main = page.locator("main");
  const favourites = main.getByRole("button", { name: "Favourites", exact: true });
  await favourites.click();
  await expect(main.getByRole("status")).toHaveText("1 entry");
  await favourites.click();
  await main.getByRole("searchbox", { name: "Search the whole vault" }).fill("review");
  await expect(page).toHaveURL(/\?q=review$/);
  await main.getByRole("button", { name: "List", exact: true }).click();
  await expect(main.locator(".v-list .v-card").first()).toBeVisible();
  expect(await axe(page), "results as a list").toEqual([]);
  await main.locator(".v-list .v-card a").first().click(); // after the bundles, which come first
  await expect(page.locator("#item-title")).toBeVisible();
  await page.goBack();
  await expect(main.getByRole("searchbox")).toHaveValue("review");
  await main.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(main.getByRole("heading", { name: "Library" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("sidebar: filters, folds, hides, and remembers", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const nav = page.locator("#vault-nav");
  await nav.getByRole("button", { name: "Evals categories" }).click();
  await expect(nav.locator("#nav-evals a").first()).toBeVisible();
  await page.reload();
  await expect(nav.locator("#nav-evals a").first()).toBeVisible();
  await nav.getByRole("searchbox", { name: "Filter entries" }).fill("debug assistant");
  await expect(nav.getByRole("link", { name: "Debug Assistant" })).toBeVisible();
  expect(await axe(page), "filtered sidebar").toEqual([]);
  await nav.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/\/prompts\/coding\/debug\/$/);
  await page.getByRole("button", { name: "Hide the sidebar" }).click();
  await expect(nav).toBeHidden();
  await page.reload();
  await expect(nav).toBeHidden();
  await page.getByRole("button", { name: "Show the sidebar" }).click();
  await expect(nav).toBeVisible();
});

test("entry: Copy stays in reach, and split shows source and preview", async ({ page }) => {
  await page.goto("/prompts/coding/debug/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("tab", { name: "Split" }).click();
  await expect(page.locator(".v-panes .v-source")).toBeVisible();
  await expect(page.locator(".v-panes .v-doc-body")).toBeVisible();
  expect(await axe(page), "split").toEqual([]);
  const copy = page.locator(".v-actions").getByRole("button", { name: /^Copy/ });
  await page.locator("main").evaluate((m) => m.scrollTo(0, m.scrollHeight));
  await expect(copy).toBeInViewport();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole("tab", { name: "Split" })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
  await expect(copy).toBeInViewport();
  expect(await axe(page), "phone").toEqual([]);
});

test("menus and dialogs open, stay on screen and close with Escape", async ({ page }) => {
  await page.goto("/prompts/coding/debug/");
  await page.getByRole("button", { name: "More ways to use this" }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  const box = (await menu.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1280);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(page.getByRole("button", { name: "More ways to use this" })).toBeFocused();

  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog).toBeVisible();
  for (const tab of ["Entries", "Storage", "App", "Versions", "About", "Appearance"]) {
    await dialog.getByRole("button", { name: tab, exact: true }).click();
    await expect(dialog.getByRole("heading", { level: 3, name: tab })).toBeVisible();
    expect(await axe(page), tab).toEqual([]);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.locator("main h1").click(); // focus back on the page
  await page.keyboard.press("?");
  const help = page.getByRole("dialog", { name: "Help" });
  await expect(help).toBeVisible();
  expect(await axe(page), "Help").toEqual([]);
  await help.getByRole("searchbox").fill("another device");
  await expect(help.getByRole("heading", { level: 4 })).toHaveCount(1);
  await help.getByRole("button", { name: "Open Storage" }).click();
  await expect(dialog.getByRole("heading", { level: 3, name: "Storage" })).toBeVisible();
});

test("a tool guide has its parts, leads to matching entries, and copies as a prompt of your own", async ({ page }) => {
  await page.goto("/commands/chatgpt/");
  await page.getByRole("main").getByRole("link", { name: /^ChatGPT guide/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "ChatGPT guide" })).toBeVisible();
  for (const name of ["Start here", "Common mistakes", "Use these with it", "Sources"]) await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  await page.getByRole("region", { name: "Use these with it" }).getByRole("link", { name: /Data Analysis/i }).click();
  await expect(page).toHaveURL(/\/prompts\/data\/data-analysis\/$/);
  await page.goBack();
  await page.getByRole("button", { name: "Make it mine" }).click();
  await expect(page).toHaveURL(/\/mine\/entry\/\?id=.*edit=1/);
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("ChatGPT guide");
});

test("320 and 390px wide: no horizontal scroll, the drawer opens and closes", async ({ page }) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of PAGES) {
      await page.goto(path);
      const overflow = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll("main, .v-actions")].map((m) => m.scrollWidth - m.clientWidth)));
      expect(overflow, `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: /Skills/ }).click();
  await expect(page).toHaveURL(/\/skills\/$/);
  await expect(page.locator("#vault-nav")).toHaveAttribute("data-open", "false");
});

test("phone: the header keeps the name, search, Settings and Help, and the rest is under More", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const header = page.locator("header.v-header");
  await expect(header.getByText("AI Vault", { exact: true })).toBeVisible();
  await expect(header.getByRole("button", { name: /^Switch to/ })).toBeHidden();
  await header.getByRole("button", { name: "More" }).click();
  await page.getByRole("menuitem", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  for (const name of ["Settings", "Help"]) {
    await header.getByRole("button", { name }).click();
    await expect(page.getByRole("dialog", { name })).toBeVisible();
    expect(await axe(page), name).toEqual([]);
    await page.keyboard.press("Escape");
  }
});

test("back up, delete everything, undo, and restore with a look inside first", async ({ page }) => {
  await page.goto("/");
  await page.evaluate((d) => localStorage.setItem("ai-vault-data", JSON.stringify(d)), DATA);
  await page.reload();
  await page.waitForLoadState("networkidle");
  const settings = page.getByRole("dialog", { name: "Settings" });
  const openStorage = async () => { await page.getByRole("button", { name: "Settings" }).click(); await settings.getByRole("button", { name: "Storage", exact: true }).click(); };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("ai-vault-data")!));

  await openStorage();
  const [download] = await Promise.all([page.waitForEvent("download"), settings.getByRole("button", { name: "Back up" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^promptuary-ai-vault-backup-\d{4}-\d\d-\d\d\.json$/);
  const backup = readFileSync(await download.path(), "utf8");
  expect(JSON.parse(backup).counts).toEqual({ entries: 0, favourites: 1, notes: 1, blanks: 0 });

  // The message is inside the open dialog, so its Undo can be reached
  await settings.getByRole("button", { name: "Delete everything…" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete everything" }).click();
  await expect.poll(async () => (await saved()).favourites).toEqual([]);
  await settings.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await saved()).notes["prompts/coding/debug"]?.text).toBe("Mine");

  await page.evaluate(() => localStorage.setItem("ai-vault-data", JSON.stringify({ version: 1, favourites: ["prompts/coding/code-review"], notes: {}, vars: {}, recent: [] })));
  await page.reload();
  await page.waitForLoadState("networkidle");
  await openStorage();
  const choose = (name: string, text: string) => settings.locator("input[type=file]").setInputFiles({ name, mimeType: "application/json", buffer: Buffer.from(text) });
  await choose("todos.json", JSON.stringify({ app: "promptuary-todos", data: {} }));
  await expect(settings.getByText("isn't an AI Vault backup")).toBeVisible();
  await choose("backup.json", backup);
  await expect(settings.getByText("1 favourite, 1 note")).toBeVisible();
  expect(await axe(page), "restore").toEqual([]);
  expect((await saved()).favourites).toHaveLength(1);
  await settings.getByRole("button", { name: "Add to what’s here" }).click();
  await expect.poll(async () => (await saved()).favourites).toHaveLength(2);
});

const write = async (page: Page, title: string, body: string) => {
  await page.getByRole("button", { name: "New", exact: true }).first().click();
  await page.getByRole("menuitem", { name: "Prompt" }).click();
  await page.getByRole("textbox", { name: "Title" }).fill(title);
  await page.getByRole("textbox", { name: "Text, in Markdown" }).fill(body);
  await expect(page.getByText("Saved on this device", { exact: true })).toBeVisible();
};

test("your own prompt: write, find, fill in, edit, compare, restore, delete and undo", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await write(page, "Zebra reviewer", "Review this {{LANGUAGE}} code for stripes.");
  expect(await axe(page), "editor").toEqual([]);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Zebra reviewer" })).toBeVisible();
  await page.getByRole("textbox", { name: /^Language/ }).first().fill("Rust");
  await page.reload();
  await expect(page.getByRole("textbox", { name: /^Language/ }).first()).toHaveValue("Rust");

  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("combobox").fill("stripes"); // only in its text
  await expect(page.getByRole("option").first()).toContainText("Zebra reviewer");
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 320, height: 700 });
  const bar = await page.locator(".v-actions").evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(bar, "the phone bar with Edit and Copy").toBeLessThanOrEqual(0);
  await expect(page.locator(".v-actions").getByRole("button", { name: /^Copy/ })).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1280, height: 860 });

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByRole("textbox", { name: "Text, in Markdown" }).fill("Something else entirely.");
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "More ways to use this" }).click();
  await page.getByRole("menuitem", { name: "Version history" }).click();
  const history = page.getByRole("dialog", { name: "Version history" });
  await expect(history.locator(".v-diff .del", { hasText: "stripes" })).toBeVisible();
  expect(await axe(page), "history").toEqual([]);
  await history.getByRole("button", { name: "Restore this version" }).click();
  await expect(page.locator(".v-doc-body")).toContainText("for stripes");

  await page.getByRole("button", { name: "More ways to use this" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/mine\/$/);
  await expect(page.getByText("Nothing of yours yet")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await page.getByRole("heading", { level: 3, name: "Zebra reviewer" }).click();
  await expect(page.getByRole("textbox", { name: /^Language/ }).first()).toHaveValue("Rust"); // its blanks came back too
});

test("make it mine copies a built-in entry; New alone creates nothing", async ({ page }) => {
  await page.goto("/prompts/coding/debug/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Make it mine" }).click();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue("Debug Assistant");
  await expect(page.getByRole("textbox", { name: "Text, in Markdown" })).toHaveValue(/ERROR_MESSAGE/);
  await page.goto("/mine/");
  await page.waitForLoadState("networkidle");
  await page.keyboard.press("n");
  await expect(page.getByRole("textbox", { name: "Title" })).toBeFocused();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".v-card")).toHaveCount(1);
});

test("the same entry in two tabs: follows, then asks, and Keep both keeps both", async ({ page, context }) => {
  await page.goto("/mine/");
  await page.waitForLoadState("networkidle");
  await write(page, "Shared", "One");
  const other = await context.newPage();
  await other.goto(page.url());
  const mine = page.getByRole("textbox", { name: "Text, in Markdown" }), theirs = other.getByRole("textbox", { name: "Text, in Markdown" });
  await theirs.fill("Two");
  await expect(mine).toHaveValue("Two");
  // Both change it before either is saved
  await Promise.all([mine.fill("From here"), theirs.fill("From there")]);
  await expect.poll(async () => (await page.locator(".v-conflict").count()) + (await other.locator(".v-conflict").count())).toBe(1);
  const loser = (await page.locator(".v-conflict").count()) ? page : other;
  expect(await axe(loser), "conflict").toEqual([]);
  await loser.getByRole("button", { name: "Keep both" }).click();
  await expect(loser.locator(".v-conflict")).toHaveCount(0);
  await loser.goto("/mine/");
  await expect(loser.locator(".v-card")).toHaveCount(2);
});

test("text typed just before the page closes is not lost", async ({ page }) => {
  await page.goto("/mine/");
  await page.waitForLoadState("networkidle");
  await write(page, "Hasty", "Start");
  await page.getByRole("textbox", { name: "Text, in Markdown" }).fill("The last words");
  await page.goto("/mine/"); // at once, before the half second is over
  await page.getByRole("heading", { level: 3, name: "Hasty" }).click();
  await expect(page.locator(".v-doc-body")).toContainText("The last words");
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("ai-vault-draft-")))).toEqual([]);
});

test("import: paste, a skill folder in a ZIP, duplicates and Undo; export opens again somewhere else", async ({ page, browser }) => {
  await page.goto("/mine/");
  await page.waitForLoadState("networkidle");
  const dialog = page.getByRole("dialog", { name: "Import" });
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await dialog.getByRole("textbox").fill("---\nname: tidy-up\ndescription: Use when files are messy\nallowed-tools: Read\n---\n\nTidy {{FOLDER}}.");
  expect(await axe(page), "import").toEqual([]);
  await dialog.getByRole("button", { name: "Continue" }).click();
  await expect(dialog.getByLabel("Type of Tidy up")).toHaveValue("skill");
  await dialog.getByRole("button", { name: "Add 1 entry" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Tidy up" })).toBeVisible();
  await page.locator("input[type=file][aria-label='Files to add to this skill']").setInputFiles({ name: "run.sh", mimeType: "text/x-sh", buffer: Buffer.from("echo hi") });
  await page.getByRole("button", { name: /^run\.sh/ }).click();
  await expect(page.getByRole("dialog", { name: "run.sh" })).toContainText("never runs scripts");
  expect(await axe(page), "a skill's file").toEqual([]);
  await page.keyboard.press("Escape");

  await page.goto("/mine/");
  await page.getByRole("button", { name: "Export" }).click();
  const [zip] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: /^Everything/ }).click()]);
  expect(zip.suggestedFilename()).toMatch(/^ai-vault-entries-\d{4}-\d\d-\d\d\.zip$/);
  const buffer = readFileSync(await zip.path());
  const pick = async (p: Page) => {
    await p.locator("main").getByRole("button", { name: "New" }).or(p.locator("header").getByRole("button", { name: "New" })).first().click();
    await p.getByRole("menuitem", { name: "Import…" }).click();
    await p.locator("input[aria-label='Files to import']").setInputFiles({ name: "mine.zip", mimeType: "application/zip", buffer });
  };
  await pick(page);
  await expect(dialog.getByText("You already have this one.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: /^Add/ })).toBeDisabled();

  const other = await (await browser.newContext()).newPage();
  await other.goto("/mine/");
  await other.waitForLoadState("networkidle");
  await pick(other);
  await expect(other.getByText("Comes with a script.")).toBeVisible();
  expect(await axe(other), "what was found").toEqual([]);
  await other.getByRole("button", { name: "Add 1 entry" }).click();
  await expect(other.getByRole("button", { name: /^run\.sh/ })).toBeVisible();
  await other.getByRole("button", { name: "Undo" }).click();
  await expect(other.getByText("This entry isn’t in this browser")).toBeVisible();
  await other.context().close();
});

test("files dropped on the page open Import", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(["Explain {{TOPIC}} simply."], "explain-simply.md", { type: "text/markdown" }));
    document.body.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data }));
  });
  await expect(page.getByRole("dialog", { name: "Import" }).getByRole("checkbox", { name: "Explain simply" })).toBeChecked();
});

test("sync to a folder: writes files, follows changes both ways, asks about conflicts and never deletes by itself", async ({ page }) => {
  // A real folder, but the browser's own: a test can't click the system's folder window
  await page.addInitScript(() => {
    Object.assign(window, { showDirectoryPicker: async () => (await navigator.storage.getDirectory()).getDirectoryHandle("vault", { create: true }) });
  });
  const put = (path: string, text: string) => page.evaluate(async ([path, text]) => {
    let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("vault", { create: true });
    const parts = path.split("/");
    for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p, { create: true });
    const w = await (await dir.getFileHandle(parts.at(-1)!, { create: true })).createWritable();
    await w.write(text);
    await w.close();
  }, [path, text]);
  const read = (path: string) => page.evaluate(async (path) => {
    try {
      let dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("vault");
      const parts = path.split("/");
      for (const p of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(p);
      return await (await (await dir.getFileHandle(parts.at(-1)!)).getFile()).text();
    } catch { return null; }
  }, path);
  const settings = page.getByRole("dialog", { name: "Settings" });
  const openStorage = async () => {
    await page.getByRole("button", { name: "Settings" }).click();
    await settings.getByRole("button", { name: "Storage", exact: true }).click();
  };

  await page.goto("/mine/");
  await page.waitForLoadState("networkidle");
  await put("skills/from-disk/SKILL.md", "---\nname: from-disk\ndescription: Was there\nallowed-tools: Read\n---\n\nHello");
  await put("skills/from-disk/run.sh", "echo hi");
  await put("private.md", "not ours");
  await write(page, "From here", "One");
  await page.getByRole("button", { name: "Done" }).click();
  await openStorage();
  await settings.getByRole("button", { name: "Choose a folder…" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("1 entry of yours will be written there. 1 entry found there will be added here.");
  await page.getByRole("button", { name: "Start syncing" }).click();
  await expect(settings.getByText(/is in step with AI Vault/)).toBeVisible();
  expect(await axe(page), "storage, synced").toEqual([]);
  await expect.poll(() => read("prompts/from-here.md")).toContain("One");
  expect(await read("private.md")).toBe("not ours");
  expect(await read("skills/from-disk/SKILL.md")).toContain("allowed-tools: Read");

  // From the folder to here
  await put("prompts/from-here.md", "---\ntitle: From here\n---\n\nTwo, from my editor");
  await settings.getByRole("button", { name: "Sync now" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".v-doc-body")).toContainText("Two, from my editor");

  // Both change: it asks
  await page.getByRole("link", { name: "Edit" }).click();
  await put("prompts/from-here.md", "---\ntitle: From here\n---\n\nThree, from my editor");
  await page.getByRole("textbox", { name: "Text, in Markdown" }).fill("Three, from here");
  await expect(page.getByText("Saved on this device", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Decide", exact: true }).click();
  await expect(settings.getByText("Changed here and in the folder.")).toBeVisible();
  expect(await axe(page), "a decision").toEqual([]);
  await settings.getByRole("button", { name: "Keep both: From here" }).click();
  await expect.poll(() => read("prompts/from-here.md")).toContain("Three, from here");
  await expect(page.getByRole("button", { name: "Decide", exact: true })).toHaveCount(0); // the notice goes by itself
  await expect.poll(() => read("prompts/from-here-from-the-folder.md")).toContain("Three, from my editor");

  // Deleted here: the file stays until the user says so
  await page.goto("/mine/");
  await page.getByRole("heading", { level: 3, name: "From disk" }).click();
  await page.getByRole("button", { name: "More ways to use this" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Decide", exact: true }).click();
  expect(await read("skills/from-disk/run.sh")).toBe("echo hi");
  await settings.getByRole("button", { name: "Delete the file: From disk" }).click();
  await expect.poll(() => read("skills/from-disk/SKILL.md")).toBeNull();
  await expect.poll(() => read("skills/from-disk/run.sh")).toBeNull();

  await settings.getByRole("button", { name: "Stop syncing" }).click();
  await expect(settings.getByRole("button", { name: "Choose a folder…" })).toBeVisible();
  expect(await read("prompts/from-here.md")).toContain("Three, from here");
});

/** Puts an entry of the user's own straight into the database: there's no editor yet. */
const addOwn = (page: Page, title: string) => page.evaluate((title) => new Promise<void>((resolve, reject) => {
  const req = indexedDB.open("ai-vault");
  req.onerror = () => reject(req.error);
  req.onsuccess = () => {
    const tx = req.result.transaction(["entries", "files"], "readwrite");
    const id = crypto.randomUUID(), at = new Date().toISOString();
    tx.objectStore("entries").put({ id, kind: "skill", title, description: "", body: "Do {{THIS}}", tags: [], collections: [], created: at, updated: at });
    tx.objectStore("files").put({ entryId: id, path: "scripts/run.sh", bytes: Uint8Array.from([0, 200, 255]) });
    tx.oncomplete = () => { req.result.close(); const c = new BroadcastChannel("ai-vault"); c.postMessage("changed"); setTimeout(() => { c.close(); resolve(); }, 50); };
  };
}), title);
const ownFiles = (page: Page) => page.evaluate(() => new Promise<number[][]>((resolve) => {
  const req = indexedDB.open("ai-vault");
  req.onsuccess = () => { const all = req.result.transaction("files").objectStore("files").getAll(); all.onsuccess = () => { req.result.close(); resolve(all.result.map((f) => [...f.bytes])); }; };
}));

test("your own entries: in a backup, back after Undo, restored in an empty browser, and in step with other tabs", async ({ page, context, browser }) => {
  const openStorage = async (p: Page) => {
    await p.goto("/");
    await p.waitForLoadState("networkidle");
    await p.getByRole("button", { name: "Settings" }).click();
    const s = p.getByRole("dialog", { name: "Settings" });
    await s.getByRole("button", { name: "Storage", exact: true }).click();
    return s;
  };
  const settings = await openStorage(page);
  await expect(settings.getByText("Nothing saved yet.")).toBeVisible();
  const other = await context.newPage();
  await other.goto("/");
  await addOwn(other, "My skill");
  await expect(settings.getByText(/^1 entry of your own: /)).toBeVisible(); // told by the other tab

  const [download] = await Promise.all([page.waitForEvent("download"), settings.getByRole("button", { name: "Back up" }).click()]);
  const backup = readFileSync(await download.path(), "utf8");
  expect(JSON.parse(backup)).toMatchObject({ version: 2, counts: { entries: 1 }, own: { entries: [{ title: "My skill" }] } });

  await settings.getByRole("button", { name: "Delete everything…" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete everything" }).click();
  await expect(settings.getByText("Nothing saved yet.")).toBeVisible();
  expect(await ownFiles(page)).toEqual([]);
  await settings.getByRole("button", { name: "Undo" }).click();
  await expect(settings.getByText(/^1 entry of your own: /)).toBeVisible();
  expect(await ownFiles(page)).toEqual([[0, 200, 255]]);

  const empty = await browser.newContext();
  const fresh = await empty.newPage();
  const there = await openStorage(fresh);
  await there.locator("input[type=file]").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(backup) });
  await there.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(there.getByText(/^1 entry of your own: /)).toBeVisible();
  expect(await ownFiles(fresh)).toEqual([[0, 200, 255]]);
  await empty.close();
});

test("a browser that blocks the database can still back up and restore the rest, and says so", async ({ page }) => {
  await page.addInitScript(() => { IDBFactory.prototype.open = () => { throw new DOMException("blocked", "SecurityError"); }; });
  await page.goto("/");
  await page.evaluate((d) => localStorage.setItem("ai-vault-data", JSON.stringify(d)), DATA);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Settings" }).click();
  const settings = page.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("button", { name: "Storage", exact: true }).click();
  await expect(settings.getByText("can’t be opened right now")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), settings.getByRole("button", { name: "Back up" }).click()]);
  await expect(settings.getByText("this backup doesn’t include them")).toBeVisible();
  const backup = readFileSync(await download.path(), "utf8");
  await page.evaluate(() => localStorage.removeItem("ai-vault-data"));
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Settings" }).click();
  await settings.getByRole("button", { name: "Storage", exact: true }).click();
  await settings.locator("input[type=file]").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(backup) });
  await settings.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(settings.getByText(/^1 favourite, 1 note: /)).toBeVisible();
});

test("two tabs: neither one overwrites what the other saved", async ({ page, context }) => {
  await page.goto("/prompts/coding/debug/");
  const other = await context.newPage();
  await other.goto("/prompts/coding/code-review/");
  await page.getByRole("button", { name: /Add “Debug Assistant” to favourites/ }).click();
  await other.getByRole("button", { name: /^Add “.*” to favourites/ }).first().click();
  expect((await page.evaluate(() => JSON.parse(localStorage.getItem("ai-vault-data")!))).favourites.sort()).toEqual(["prompts/coding/code-review", "prompts/coding/debug"]);
});

test("what's new: once after an update, never to a new visitor; unreadable data is kept", async ({ page }) => {
  const card = page.getByRole("complementary", { name: /What’s new/ });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(card).toHaveCount(0);
  await page.evaluate(() => { localStorage.setItem("ai-vault-last-version", "1.0.0"); localStorage.setItem("ai-vault-data", "{broken"); });
  await page.reload();
  await expect(card).toBeVisible();
  expect(await axe(page)).toEqual([]);
  await expect(page.getByText("Nothing was deleted.")).toBeVisible();
  await page.goto("/prompts/coding/debug/"); // saves the recently viewed list over the broken text
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("ai-vault-data-unreadable"))).toBe("{broken");
});

test.describe("offline", () => {
  test.use({ serviceWorkers: "allow" });
  test("after one visit, pages never opened before open without a connection", async ({ page, context }) => {
    await page.goto("/");
    await expect.poll(() => page.evaluate(async () => {
      const name = (await caches.keys()).find((k) => k.startsWith("ai-vault-pages-"));
      return name ? (await (await caches.open(name)).keys()).length : 0;
    }), { timeout: 25_000 }).toBeGreaterThan(100);
    await context.setOffline(true);
    await page.goto("/prompts/coding/debug/");
    await expect(page.getByRole("heading", { level: 1, name: "Debug Assistant" })).toBeVisible();
    await page.getByRole("link", { name: /^Skills/ }).first().click(); // moving inside the app as well
    await expect(page.getByRole("heading", { level: 1, name: /Skills/ })).toBeVisible();
    // Offline this is a full page load, so the shortcut works once the page is ready
    await expect(async () => {
      if (!(await page.getByRole("combobox").isVisible())) await page.keyboard.press("ControlOrMeta+k");
      await expect(page.getByRole("combobox")).toBeVisible({ timeout: 500 });
    }).toPass();
    await page.getByRole("combobox").fill("stack trace");
    await expect(page.getByRole("option").first()).toBeVisible();
  });
});

test("bundle: one answer fills every step, then copy all, add to Yours, undo, and download", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Ship a feature" }).click();
  await page.waitForURL("**/bundles/ship-a-feature/");
  await page.getByRole("textbox", { name: "The feature" }).locator("visible=true").fill("Saved baskets");
  await page.getByRole("button", { name: "Copy all" }).click();
  await expect(page.getByText(/All 6 steps copied/)).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.match(/<step number=/g)).toHaveLength(6);
  expect(text.match(/Saved baskets/g)!.length).toBeGreaterThan(2);

  await page.getByRole("button", { name: "Show the text of Acceptance Criteria" }).click();
  await expect(page.locator(".v-bundle-steps .v-doc strong", { hasText: "Saved baskets" })).toBeVisible();

  const count = page.locator("#vault-nav").getByRole("link", { name: /^Yours/ });
  await page.getByRole("button", { name: "Add to Yours" }).click();
  await expect(count).toHaveText(/6$/);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(count).toHaveText(/0$/);
  await page.getByRole("button", { name: "Add to Yours" }).click();
  await page.getByRole("link", { name: "See in Yours" }).click();
  await expect(page.getByRole("status").filter({ hasText: "6 entries" })).toBeVisible();
  await page.getByRole("link", { name: "Acceptance Criteria" }).click(); // the copy already has the answer
  await expect(page.locator("#doc-panel strong", { hasText: "Saved baskets" })).toBeVisible();

  await page.goto("/bundles/ship-a-feature/");
  await expect(page.getByRole("textbox", { name: "The feature" }).locator("visible=true")).toHaveValue("Saved baskets");
  await page.getByRole("button", { name: "Download for your tool" }).click();
  const file = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Claude Code" }).click();
  expect((await file).suggestedFilename()).toBe("ship-a-feature-claude-code.zip");
});

test("tour: offered on the first visit, works with the keyboard, stays away afterwards and starts again from Help", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  test.setTimeout(120_000); // ten stops, each checked by axe
  const tour = page.getByRole("dialog", { name: /Find anything|Start with a job|Look around the library|Add your own|It stays with you/ });
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 700 });
    if (width === 1280) await page.getByRole("button", { name: "Take the tour" }).click();
    else {
      await page.goto("/prompts/");
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "Help" }).click();
      await page.getByRole("button", { name: "Take the tour" }).click();
      await page.waitForURL((u) => u.pathname === "/");
    }
    for (let n = 1; n <= 5; n++) {
      await expect(tour).toContainText(`${n} of 5`);
      expect(await axe(page), `stop ${n} at ${width}`).toEqual([]);
      const box = (await tour.boundingBox())!;
      expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= 700, `stop ${n} at ${width} is on the screen`).toBe(true);
      await page.keyboard.press(n === 2 ? "ArrowRight" : "Enter");
    }
    await expect(tour).toHaveCount(0);
  }
  await page.reload();
  await expect(page.getByRole("heading", { name: "Library" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Take the tour" })).toHaveCount(0);
});

test("dialog: Esc and Tab still work after the focused button goes away", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const settings = page.getByRole("dialog", { name: "Settings" });
  const lose = () => page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(settings).toBeVisible();
  await lose();
  await page.keyboard.press("Tab");
  expect(await settings.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await lose();
  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
});
