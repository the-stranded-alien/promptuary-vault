import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { addFound, entryText, findEntries, matchOf, placeEntries, readEntry, readFrontMatter, toFiles, type RawFile } from "@/lib/files";
import { emptyOwn, type OwnEntry, type OwnKind } from "@/lib/own";
import { makeZip, readZip } from "@/lib/zip";

const enc = (s: string) => new TextEncoder().encode(s);
const file = (path: string, text: string): RawFile => ({ path, bytes: enc(text) });
const entry = (kind: OwnKind, title: string, more: Partial<OwnEntry> = {}): OwnEntry =>
  ({ id: crypto.randomUUID(), kind, title, description: "", body: "Text", tags: [], collections: [], extra: "", created: "2026-01-01T00:00:00.000Z", updated: "2026-01-01T00:00:00.000Z", ...more });

describe("front matter", () => {
  it("reads every way of writing a value", () => {
    const { front, body } = readFrontMatter(`\uFEFF---\r\nname: my-skill # why\r\ndescription: >-\r\n  Use when\r\n  it rains\r\ntags: [a, "b, c", 'it''s']\r\ncollections:\r\n  - Work\r\n  - "Home"\r\n---\r\n\r\nHello\r\n---\r\nstill text`);
    expect(front).toMatchObject({ name: "my-skill", description: "Use when it rains", tags: ["a", "b, c", "it's"], collections: ["Work", "Home"], extra: "" });
    expect(body).toBe("Hello\n---\nstill text");
  });
  it("keeps what it doesn't know, word for word", () => {
    const extra = "allowed-tools: Read, Bash(git:*)\nhooks:\n  PreToolUse:\n    - matcher: \"Bash\"\n# a remark\nmodel: opus";
    expect(readFrontMatter(`---\ndescription: 'x: y'\n${extra}\n---\nBody`).front).toMatchObject({ description: "x: y", extra });
  });
  it("leaves a value it can't read where it was", () => {
    expect(readFrontMatter("---\ntitle: {a: b}\ntags: &x [q]\n---\nB").front).toMatchObject({ extra: "title: {a: b}\ntags: &x [q]", tags: [] });
  });
  it("isn't fooled by a line across the page, or a front matter that never ends", () => {
    expect(readFrontMatter("---\nJust text\n---\nmore")).toEqual({ front: null, body: "---\nJust text\n---\nmore" });
    expect(readFrontMatter("---\nname: x\nno end").front).toBeNull();
    expect(readFrontMatter("---\n---\nBody")).toMatchObject({ body: "Body" });
  });
});

describe("files to entries", () => {
  it("knows the type from the folder, then from the front matter", () => {
    const kind = (p: string, t = "x") => readEntry(p, t).kind;
    expect([kind("a/SKILL.md"), kind(".claude/commands/x.md"), kind("evals/x.md"), kind("x.md"), kind("x.md", "---\nname: a\ndescription: b\n---\nc"), kind("x.md", "---\nargument-hint: \"[x]\"\n---\nc")]).toEqual(["skill", "command", "eval", "prompt", "skill", "command"]);
  });
  it("finds a title somewhere", () => {
    const title = (p: string, t: string) => readEntry(p, t).title;
    expect([title(".md", "# Big idea\ntext"), title(".md", "Write it."), title("pr-review.md", "x"), title("tools/lint-it/SKILL.md", "x"), title(".md", "")]).toEqual(["Big idea", "Write it.", "Pr review", "Lint it", "Untitled"]);
  });
  it("gives each skill its own files", () => {
    const { found, left } = findEntries([
      file("r/a/SKILL.md", "A"), file("r/a/scripts/x.sh", "echo"), file("r/a/ref.md", "ref"), file("r/a/inner/SKILL.md", "B"), file("r/a/inner/y.txt", "y"),
      file("r/note.md", "note"), file("r/pic.png", "\u0000"), file("__MACOSX/r/._note.md", "junk"), file("r/.DS_Store", "junk"),
    ]);
    expect(found.map((f) => [f.source, f.files.map((x) => x.path)])).toEqual([["r/a/inner/SKILL.md", ["y.txt"]], ["r/a/SKILL.md", ["scripts/x.sh", "ref.md"]], ["r/note.md", []]]);
    expect(left).toEqual(["r/pic.png"]);
  });
  it("never keeps a path that leaves the skill's folder", () => {
    const { found, left } = findEntries([file("s/SKILL.md", "A"), file("s/../../evil.sh", "x"), file("s\\..\\evil2.sh", "x"), file("s/ok.sh", "x")]);
    expect(found[0].files.map((f) => f.path)).toEqual(["ok.sh"]);
    expect(left).toHaveLength(2);
  });
});

describe("there and back", () => {
  const entries = [
    entry("prompt", "Client: email \"v2\"", { description: "One line", tags: ["a, b", "c"], collections: ["Work"], extra: "model: opus" }),
    entry("skill", "PR review", { description: "Use when: reviewing", extra: "allowed-tools: Read", tags: ["t"], collections: ["Work"] }),
    entry("command", "Stand-up", { body: "Do $ARGUMENTS" }), entry("workflow", "Flow"), entry("eval", "Café"),
  ];
  const own = { entries, files: [{ entryId: entries[1].id, path: "scripts/a.bin", bytes: Uint8Array.from([0, 255, 7]) }], versions: [] };

  it("a ZIP gives back the same entries, inside a folder too", async () => {
    const files = await readZip(new Uint8Array(await (await makeZip(toFiles(own, []))).arrayBuffer()));
    for (const all of [files, files.map((f) => ({ ...f, path: `unpacked/${f.path}` }))]) {
      const { found, left } = findEntries(all);
      expect(left).toEqual([]);
      const back = addFound(emptyOwn(), found.map((f) => ({ found: f }))).own;
      const plain = (list: OwnEntry[]) => list.map((e) => ({ ...e, updated: "" })).sort((a, b) => a.id.localeCompare(b.id));
      expect(plain(back.entries)).toEqual(plain(entries));
      expect(back.files).toEqual(own.files);
    }
  });
  it("puts them where AI tools look, with names that don't clash", () => {
    const placed = placeEntries({ entries: [...entries, entry("skill", "pr Review", { created: "2026-02-01T00:00:00.000Z" })], files: [] });
    expect(placed.map((p) => p.path).sort()).toEqual(["commands/stand-up.md", "evals/cafe.md", "prompts/client-email-v2.md", "skills/pr-review-2/SKILL.md", "skills/pr-review/SKILL.md", "workflows/flow.md"]);
    expect(placed.find((p) => p.path.includes("pr-review-2"))!.text).toContain("name: pr-review-2\n");
    expect(entryText(entries[1], "pr-review")).toBe("---\nname: pr-review\ndescription: \"Use when: reviewing\"\nallowed-tools: Read\n---\n\nText\n");
  });
  it("keeps a file where it was after a new title", () => {
    const e = entry("prompt", "Old");
    expect(placeEntries({ entries: [{ ...e, title: "New" }], files: [] }, new Map([[e.id, "prompts/old.md"]]))[0].path).toBe("prompts/old.md");
  });
  it("says what is already here, and replacing keeps the old text", () => {
    const f = readEntry("commands/stand-up.md", entryText(entries[2], "stand-up"));
    expect(matchOf(f, own)).toMatchObject({ state: "same" });
    const changed = { ...f, body: "Other" };
    expect(matchOf(changed, own)).toMatchObject({ state: "different", entry: { id: entries[2].id } });
    const { own: after } = addFound(own, [{ found: changed, replaces: entries[2].id }]);
    expect(after.entries).toHaveLength(5);
    expect(after.entries.find((e) => e.id === entries[2].id)).toMatchObject({ body: "Other", title: "Stand up" });
    expect(after.versions).toMatchObject([{ entryId: entries[2].id, entry: { body: "Do $ARGUMENTS" } }]);
  });
});

describe("ZIP files", () => {
  it("says so when it can't be opened, or is too big", async () => {
    await expect(readZip(enc("not a zip"))).rejects.toThrow("can’t be opened");
    const big = new JSZip();
    big.file("a.md", new Uint8Array(51_000_000));
    await expect(readZip(await big.generateAsync({ type: "uint8array", compression: "STORE" }))).rejects.toThrow("more than AI Vault can take");
  }, 30_000);
});
