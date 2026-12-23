import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateConfig, validateReference, type RawCategory, type RawSection } from "@/lib/schema";
import { referenceToMarkdown } from "@/lib/reference";

const root = path.resolve(__dirname, "..");
const config = JSON.parse(fs.readFileSync(path.join(root, "config/resources.json"), "utf-8"));

describe("config/resources.json", () => {
  it("is valid", () => {
    expect(validateConfig(config)).toEqual([]);
  });

  it("points at files that exist, and reference files are valid", () => {
    const problems: string[] = [];
    for (const s of config.sections)
      for (const c of s.categories)
        for (const i of c.items) {
          const file = path.join(root, "resources", s.id, i.file);
          if (!fs.existsSync(file)) { problems.push(`${s.id}/${c.id}/${i.id}: missing ${i.file}`); continue; }
          if (i.file.endsWith(".json")) {
            const data = JSON.parse(fs.readFileSync(file, "utf-8"));
            problems.push(...validateReference(data, `${s.id}/${c.id}/${i.id}`));
            expect(referenceToMarkdown(i.title, data)).toContain(`# ${i.title}`);
          }
        }
    expect(problems).toEqual([]);
  });
});

describe("validateConfig", () => {
  const good = { sections: [{ id: "prompts", name: "Prompts", icon: "message", description: "d", categories: [{ id: "c", name: "C", icon: "code", items: [{ id: "a", title: "A", description: "d", file: "c/a.md", tags: ["x"] }] }] }] };

  it("accepts a minimal config", () => expect(validateConfig(good)).toEqual([]));

  it("names the entry that is wrong", () => {
    const bad = structuredClone(good);
    bad.sections[0].categories[0].items.push({ id: "a", title: "", description: "d", file: "../x.txt", tags: ["x"] });
    const errors = validateConfig(bad);
    expect(errors.some((e) => e.includes("duplicate item id"))).toBe(true);
    expect(errors.some((e) => e.includes('"title" is required'))).toBe(true);
    expect(errors.some((e) => e.includes('"file" must be'))).toBe(true);
  });

  it("rejects unknown icons and non-slug ids", () => {
    const bad = structuredClone(good);
    bad.sections[0].icon = "rocket";
    bad.sections[0].id = "Bad Id";
    const errors = validateConfig(bad);
    expect(errors.some((e) => e.includes("unknown icon"))).toBe(true);
    expect(errors.some((e) => e.includes("lowercase slug"))).toBe(true);
  });

  it("rejects a bad shape", () => expect(validateConfig([])).toHaveLength(1));
});

describe("validateReference", () => {
  it("flags unknown variants", () => {
    expect(validateReference({ type: "reference", sections: [{ variant: "nope", title: "x" }] }, "k")[0]).toContain("unknown variant");
  });
  it("accepts every known variant", () => {
    expect(validateReference({ type: "reference", sections: [
      { variant: "commands", title: "t", items: [{ cmd: "/x", desc: "d" }] },
      { variant: "code", title: "t", language: "bash", code: "ls" },
      { variant: "table", title: "t", columns: ["a"], rows: [["b"]] },
      { variant: "text", content: "hi" },
    ] }, "k")).toEqual([]);
  });
});

describe("tool guides", () => {
  const tools = ["claude", "claude-duet", "claude-code", "chatgpt", "codex", "kiro", "grok-build", "github-copilot", "gemini"];
  const notTools = ["compare", "techniques"];
  const files = [...tools, "compare"].flatMap((d) => fs.readdirSync(path.join(root, "resources/commands", d)).map((f) => path.join("resources/commands", d, f)));

  it("name their sources and the day they were checked", () => {
    for (const f of files) {
      const data = JSON.parse(fs.readFileSync(path.join(root, f), "utf-8"));
      expect(data.checked, f).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(data.sources?.length, f).toBeGreaterThan(0);
    }
  });
  // Tools change fast. At 90 days this asks for a fresh look; at 180 it stops the build.
  it("were checked against their sources recently", () => {
    const age = (f: string) => Math.floor((Date.now() - Date.parse(JSON.parse(fs.readFileSync(path.join(root, f), "utf-8")).checked)) / 864e5);
    const old = files.filter((f) => age(f) > 90);
    if (old.length) console.warn(`Guides to check again (over 90 days old):\n${old.map((f) => `  ${f}: ${age(f)} days`).join("\n")}`);
    expect(files.filter((f) => age(f) > 180), "check these against their sources, then change `checked`").toEqual([]);
  });
  it("give every tool a guide with the same parts, first in its category", () => {
    const section = config.sections.find((s: { id: string }) => s.id === "commands");
    const keys = new Set(config.sections.flatMap((s: RawSection) => s.categories.flatMap((c) => c.items.map((i) => `${s.id}/${c.id}/${i.id}`))));
    const guides = section.categories.filter((c: RawCategory) => !notTools.includes(c.id)).map((c: RawCategory) => c.items[0]);
    expect(guides.map((g: { file: string }) => g.file)).toEqual(tools.map((t) => `${t}/guide.json`));
    for (const g of guides) {
      expect(g.id, g.file).toBe("guide");
      const data = JSON.parse(fs.readFileSync(path.join(root, "resources/commands", g.file), "utf-8"));
      const parts = ["Start here", "Set it up well", "Daily habits", "Master tips", "Shortcuts and commands", "Common mistakes"];
      expect(data.sections.map((s: { title: string }) => s.title).filter((t: string) => parts.includes(t)), g.file).toEqual(parts);
      expect(data.related.length, g.file).toBeGreaterThan(2);
      for (const r of data.related) expect(keys.has(r), `${g.file}: ${r}`).toBe(true);
    }
  });
  it("keep the addresses that favourites and links already use", () => {
    const at = (id: string) => config.sections.find((s: RawSection) => s.id === "commands").categories.find((c: RawCategory) => c.id === id).items.map((i: { id: string }) => i.id);
    expect(at("claude-code-commands")).toEqual(expect.arrayContaining(["slash-commands", "keyboard-shortcuts", "hooks-examples", "mcp-setup", "settings-guide", "best-practices", "subagents", "memory-system", "custom-commands", "extended-thinking", "context-window", "debugging-sessions", "claude-md-reference"]));
    expect(at("codex-commands")).toEqual(expect.arrayContaining(["codex-cli", "codex-approval-modes", "codex-best-practices", "codex-vs-claude", "agents-md", "codex-sandbox", "codex-ci", "codex-scripting"]));
  });
  it("don't teach options that no longer exist", () => {
    // The CLI reference names some of them on purpose, to say they are gone.
    const skills = ["claude-code", "codex"].flatMap((d) => fs.readdirSync(path.join(root, "resources/skills", d)).map((f) => path.join("resources/skills", d, f)));
    for (const f of [...files, ...skills].filter((x) => !x.endsWith("cli-reference.json"))) {
      expect(fs.readFileSync(path.join(root, f), "utf-8"), f).not.toMatch(/--approval-mode|--full-auto|--quiet|CODEX\.md|CLAUDE_TOOL_(NAME|INPUT|OUTPUT)|codex-1\b/);
    }
  });
  it("has examples that are valid JSON", () => {
    for (const f of files) for (const s of JSON.parse(fs.readFileSync(path.join(root, f), "utf-8")).sections) if (s.variant === "code" && s.language === "json") expect(() => JSON.parse(s.code), `${f}: ${s.title}`).not.toThrow();
  });
});
