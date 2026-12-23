import { describe, expect, it } from "vitest";
import { entriesOf, search, tagCounts, terms } from "@/lib/search";
import type { ItemMeta, VaultIndex } from "@/lib/types";

const item = (sectionId: string, categoryId: string, id: string, title: string, description: string, tags: string[]): ItemMeta => ({
  key: `${sectionId}/${categoryId}/${id}`, id, sectionId, categoryId, title, description, tags, file: `${id}.md`, kind: "markdown", vars: [], words: 10,
});

const index: Pick<VaultIndex, "sections"> = {
  sections: [
    { id: "prompts", name: "Prompts", icon: "message", description: "", primary: true, categories: [
      { id: "coding", name: "Coding", icon: "code", items: [
        item("prompts", "coding", "code-review", "Code Review", "Review quality and security", ["review", "security"]),
        item("prompts", "coding", "debug", "Debug Assistant", "Root cause analysis", ["debug"]),
      ] },
    ] },
    { id: "skills", name: "Skills", icon: "toolkit", description: "", primary: true, categories: [
      { id: "research", name: "Research", icon: "search", items: [item("skills", "research", "summarise", "Summarise", "Condense long text", ["summary"])] },
    ] },
  ],
};
const entries = entriesOf(index);

describe("search", () => {
  it("returns everything for an empty query, in library order", () => {
    expect(search(entries, "").map((h) => h.item.id)).toEqual(["code-review", "debug", "summarise"]);
  });
  it("ranks title matches above description matches", () => {
    const hits = search(entries, "review");
    expect(hits[0].item.id).toBe("code-review");
  });
  it("needs every word to match", () => {
    expect(search(entries, "debug security")).toHaveLength(0);
    expect(search(entries, "code security").map((h) => h.item.id)).toEqual(["code-review"]);
  });
  it("matches category and section names", () => {
    expect(search(entries, "research").map((h) => h.item.id)).toEqual(["summarise"]);
  });
  it("falls back to the full text and says so", () => {
    const fullText = new Map([["prompts/coding/debug", "use a stack trace to reproduce"]]);
    const hits = search(entries, "stack trace", { fullText });
    expect(hits.map((h) => h.item.id)).toEqual(["debug"]);
    expect(hits[0].inContent).toBe(true);
  });
  it("filters by section, category and tags", () => {
    expect(search(entries, "", { sectionId: "skills" })).toHaveLength(1);
    expect(search(entries, "", { categoryId: "coding" })).toHaveLength(2);
    expect(search(entries, "", { tags: ["security"] }).map((h) => h.item.id)).toEqual(["code-review"]);
  });
  it("ignores case and accents", () => {
    expect(terms("  Résumé  CODE ")).toEqual(["resume", "code"]);
  });
  it("counts tags, most used first", () => {
    expect(tagCounts(index.sections[0].categories[0].items)[0]).toEqual({ tag: "debug", count: 1 });
  });
});
