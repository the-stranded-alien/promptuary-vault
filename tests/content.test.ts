import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validateConfig, validateReference } from "@/lib/schema";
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
  const files = ["claude-code", "codex"].flatMap((d) => fs.readdirSync(path.join(root, "resources/commands", d)).map((f) => path.join("resources/commands", d, f)));

  it("name their sources and the day they were checked", () => {
    for (const f of files) {
      const data = JSON.parse(fs.readFileSync(path.join(root, f), "utf-8"));
      expect(data.checked, f).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(data.sources?.length, f).toBeGreaterThan(0);
    }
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
