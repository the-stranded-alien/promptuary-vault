import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const THEMES = [
  { name: "light", prefs: { theme: "light", highContrast: false } },
  { name: "dark", prefs: { theme: "dark", highContrast: false } },
  { name: "light high contrast", prefs: { theme: "light", highContrast: true } },
  { name: "dark high contrast", prefs: { theme: "dark", highContrast: true } },
];
const PAGES = ["/", "/prompts/", "/prompts/coding/", "/prompts/coding/debug/", "/commands/claude-code-commands/slash-commands/", "/favourites/"];

async function axe(page: Page) {
  await page.waitForTimeout(450); // let entrance animations settle
  const result = await new AxeBuilder({ page }).analyze();
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`);
}

for (const theme of THEMES) {
  test(`no axe violations, console errors or unmapped icon colours (${theme.name})`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript((p) => localStorage.setItem("ai-vault-prefs", JSON.stringify(p)), theme.prefs);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator("main h1").first()).toBeVisible();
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
  for (const tab of ["Storage", "About", "Versions", "Appearance"]) {
    await dialog.getByRole("tab", { name: tab }).click();
    expect(await axe(page), tab).toEqual([]);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.locator("main h1").click(); // focus back on the page
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeVisible();
  await page.keyboard.press("Escape");
});

test("390px wide: no horizontal scroll, the drawer opens and closes", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of PAGES) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: /Skills/ }).click();
  await expect(page).toHaveURL(/\/skills\/$/);
  await expect(page.locator("#vault-nav")).toHaveAttribute("data-open", "false");
});
