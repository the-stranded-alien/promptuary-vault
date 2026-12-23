import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import raw from "../config/bundles.json";
import config from "../config/resources.json";
import { LAYOUTS, bundleFiles, bundleKey, copyAll, leftFor, missingFrom, searchBundles, spread, validateBundles, type Step } from "../lib/bundles";
import { addFound, findEntries } from "../lib/files";
import { emptyOwn } from "../lib/own";
import { ICON_NAMES } from "../lib/schema";
import { migrate } from "../lib/store";
import type { BundleMeta, ItemMeta } from "../lib/types";
import { extractVars } from "../lib/vars";

const text = new Map<string, string>();
const items = new Map<string, ItemMeta>(config.sections.flatMap((s) => s.categories.flatMap((c) => c.items.map((i): [string, ItemMeta] => {
  const key = `${s.id}/${c.id}/${i.id}`, body = fs.readFileSync(path.join(__dirname, "../resources", s.id, i.file), "utf-8");
  text.set(key, body);
  return [key, { ...i, key, sectionId: s.id, categoryId: c.id, kind: i.file.endsWith(".json") ? "reference" : "markdown", vars: extractVars(body), words: 1 }];
}))));
const bundles = raw.bundles as BundleMeta[];
const stepsOf = (b: BundleMeta): Step[] => b.steps.map((s) => ({ item: items.get(s.key)!, when: s.when, text: text.get(s.key)! }));
const ship = bundles.find((b) => b.id === "ship-a-feature")!;
const read = (f: { bytes: Uint8Array }) => new TextDecoder().decode(f.bytes);

describe("config/bundles.json", () => {
  it("is valid", () => expect(validateBundles(raw, items, ICON_NAMES)).toEqual([]));
  it("names what is wrong", () => {
    const bad = structuredClone(raw) as { bundles: BundleMeta[] };
    bad.bundles[0].steps[0].key = "prompts/coding/nope";
    bad.bundles[0].blanks[0].fills = ["NOT_A_BLANK"];
    bad.bundles[1].steps[0].key = "commands/claude/guide";
    bad.bundles[1].id = bad.bundles[0].id;
    const errors = validateBundles(bad, items, ICON_NAMES).join("\n");
    for (const part of ["prompts/coding/nope", "NOT_A_BLANK", "reference page", "used once"]) expect(errors).toContain(part);
  });
  it("saves its answers under a key that backups keep", () => {
    for (const b of bundles) expect(migrate({ vars: { [bundleKey(b.id)]: { GOAL: "x" } } }).vars[bundleKey(b.id)]).toEqual({ GOAL: "x" });
  });
});

describe("a bundle", () => {
  const values = spread(ship.blanks, { FEATURE: "Saved baskets", PROJECT: " " });
  it("fills one answer into every name for it, and leaves empty ones open", () => {
    expect(values).toEqual({ FEATURE: "Saved baskets", FEATURE_REQUEST: "Saved baskets" });
    expect(leftFor(ship.blanks, items.get("workflows/agentic/code-feature")!.vars)).toEqual(["ACCEPTANCE_CRITERIA"]);
  });
  it("copies every step in order, with the answers in", () => {
    const all = copyAll(ship, stepsOf(ship), values);
    expect(all.match(/<step number=/g)).toHaveLength(ship.steps.length);
    expect(all).not.toMatch(/\{\{FEATURE(_REQUEST)?\}\}/);
    expect(all).toContain("Saved baskets");
    expect(all).toContain("is a blank. Ask me");
    const claude = bundles.find((b) => b.id === "set-up-claude-code")!;
    expect(copyAll(claude, stepsOf(claude), {})).not.toContain("is a blank. Ask me");
  });
  it.each(LAYOUTS.map((l) => l.id))("downloads for %s as files that open again", (tool) => {
    for (const b of bundles) {
      const files = bundleFiles(b, stepsOf(b), {}, tool), at = LAYOUTS.find((l) => l.id === tool)!;
      expect(new Set(files.map((f) => f.path.toLowerCase())).size).toBe(b.steps.length + 1);
      expect(files[0].path).toContain("how-to-use");
      for (const f of files.slice(1)) {
        if (!at.dir) { expect(f.path).toMatch(new RegExp(`^${b.id}/\\d\\d-.+\\.md$`)); continue; }
        const [, name] = /([^/]+)\/SKILL\.md$/.exec(f.path)!;
        expect(f.path).toBe(`${at.dir}${name}/SKILL.md`);
        expect(name).toMatch(/^[a-z0-9-]{1,64}$/);
        expect(read(f)).toMatch(new RegExp(`^---\\nname: ${name}\\ndescription: ".{10,1024}"\\n`));
      }
    }
  });
  it("tells only Claude Code not to start a prompt by itself", () => {
    const file = (tool: "claude-code" | "codex", id: string) => read(bundleFiles(ship, stepsOf(ship), {}, tool).find((f) => f.path.includes(`/${id}/`))!);
    expect(file("claude-code", "code-review")).toContain("disable-model-invocation: true");
    expect(file("claude-code", "plan-before-code")).not.toContain("disable-model-invocation");
    expect(file("codex", "code-review")).not.toContain("disable-model-invocation");
  });
  it("adds only what isn't there yet, as copies that can be edited", () => {
    const steps = stepsOf(ship);
    const one = addFound(emptyOwn(), missingFrom(ship, steps, emptyOwn()).map((found) => ({ found }))).own;
    expect(one.entries).toHaveLength(ship.steps.length);
    expect(one.entries[0]).toMatchObject({ from: ship.steps[0].key, collections: ["Ship a feature"], body: steps[0].text });
    expect(missingFrom(ship, steps, one)).toEqual([]);
    expect(missingFrom(ship, steps, { entries: one.entries.slice(1) }).map((f) => f.from)).toEqual([ship.steps[0].key]);
  });
  it("can be imported back from its own ZIP", () => {
    const found = findEntries(bundleFiles(ship, stepsOf(ship), {}, "codex"));
    expect(JSON.stringify(found)).toContain("plan-before-code");
  });
  it("is found by its title and what it is for", () => {
    expect(searchBundles(bundles, "ship").map((b) => b.id)).toEqual(["ship-a-feature"]);
    expect(searchBundles(bundles, "  ")).toEqual([]);
  });
});

describe("the library", () => {
  it("has no blanks that a person couldn't understand, and no private details", () => {
    for (const [key, body] of text) {
      if (!items.get(key)!.added || items.get(key)!.kind === "reference") continue;
      expect(body, key).not.toMatch(/\/Users\/|@gmail|github\.com\/|—/);
      expect(items.get(key)!.vars.every((v) => v.length > 2), key).toBe(true);
      expect(items.get(key)!.tags.length, key).toBeGreaterThan(1);
      if (key.startsWith("skills/")) expect(items.get(key)!.description, key).toMatch(/\bUse\b/);
    }
  });
});
