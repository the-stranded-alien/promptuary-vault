import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import type { RawFile } from "@/lib/files";
import { blankEntry } from "@/lib/mine";
import { emptyOwn, type OwnKind } from "@/lib/own";
import { changeOwn, deleteEntry, readOwn, readVersions, saveEntry, saveFiles } from "@/lib/ownDb";
import { emptyBase, mergeFavourites, syncOnce, type Answer, type Folder, type SyncBase } from "@/lib/sync";

const enc = (s: string) => new TextEncoder().encode(s);
const dec = (b: Uint8Array) => new TextDecoder().decode(b);

class Memory implements Folder {
  files = new Map<string, string>();
  /** Runs once, between reading and writing. */
  meanwhile: (() => unknown) | null = null;
  async read(): Promise<RawFile[]> {
    const out = [...this.files].map(([path, t]) => ({ path, bytes: enc(t) }));
    await this.meanwhile?.();
    this.meanwhile = null;
    return out;
  }
  async write(path: string, bytes: Uint8Array, expected: Uint8Array | null) {
    if ((this.files.get(path) ?? null) !== (expected && dec(expected))) return false;
    this.files.set(path, dec(bytes));
    return true;
  }
  async remove(path: string, expected: Uint8Array) {
    if (this.files.get(path) !== dec(expected)) return !this.files.has(path);
    return this.files.delete(path);
  }
}

let disk: Memory, base: SyncBase, stars: string[];
const sync = async (answers?: Map<string, Answer>, skip?: Set<string>) => {
  const r = await syncOnce(disk, base, stars, answers, skip);
  base = structuredClone(r.base); // it is stored in between
  stars = r.favourites;
  return r;
};
const add = async (kind: OwnKind, title: string, body = "Text", more = {}) => {
  const e = { ...blankEntry(crypto.randomUUID(), kind), title, body, ...more };
  await saveEntry(e, null);
  return e.id;
};
const get = async (id: string) => (await readOwn()).entries.find((e) => e.id === id);
const edit = async (id: string, body: string) => { const e = (await get(id))!; await saveEntry({ ...e, body }, e.updated); };
const quiet = async () => { const before = new Map(disk.files), own = await readOwn(); expect(await sync()).toMatchObject({ wrote: 0, took: 0, questions: [], again: false }); expect(disk.files).toEqual(before); expect(await readOwn()).toEqual(own); };

beforeEach(async () => { disk = new Memory(); base = emptyBase(); stars = []; await changeOwn(emptyOwn); });

describe("folder sync", () => {
  it("writes everything into an empty folder, then has nothing to do", async () => {
    await add("prompt", "Hello there", "Hi {{NAME}}", { tags: ["a"], extra: "model: opus" });
    const skill = await add("skill", "PR review");
    await saveFiles(skill, [{ path: "scripts/x.sh", bytes: enc("echo") }]);
    expect(await sync()).toMatchObject({ wrote: 2, took: 0 });
    expect([...disk.files.keys()].sort()).toEqual(["prompts/hello-there.md", "skills/pr-review/SKILL.md", "skills/pr-review/scripts/x.sh", "vault.json"]);
    await quiet();
  });
  it("adds what the folder had, and leaves those files as they are", async () => {
    const text = "---\nname: x\ndescription: 'Single quotes'\nallowed-tools: Read\n---\nBody\n\n";
    disk.files.set("skills/x/SKILL.md", text).set("prompts/deep/a.md", "plain text").set("notes.md", "not ours").set("prompts/README.md", "about");
    expect(await sync()).toMatchObject({ took: 2, wrote: 0 });
    expect(disk.files.get("skills/x/SKILL.md")).toBe(text);
    expect((await readOwn()).entries.map((e) => [e.kind, e.title, e.extra]).sort()).toEqual([["prompt", "A", ""], ["skill", "X", "allowed-tools: Read"]]);
    await quiet();
  });
  it("follows a change on either side, and keeps the old text", async () => {
    const id = await add("command", "Stand-up", "One", { tags: ["daily"] });
    await sync();
    await edit(id, "Two");
    expect(await sync()).toMatchObject({ wrote: 1, took: 0 });
    expect(disk.files.get("commands/stand-up.md")).toContain("Two");
    disk.files.set("commands/stand-up.md", "Three");
    expect(await sync()).toMatchObject({ wrote: 0, took: 1 });
    expect(await get(id)).toMatchObject({ body: "Three", title: "Stand-up", tags: ["daily"] });
    expect((await readVersions(id))[0]).toMatchObject({ entry: { body: "Two" } });
    await quiet();
  });
  it.each([["mine", "here", 1], ["other", "there", 1], ["both", "here", 2]] as const)("asks when both changed; %s", async (how, left, n) => {
    const id = await add("prompt", "P", "start");
    await sync();
    await edit(id, "here");
    disk.files.set("prompts/p.md", "---\ntitle: P\n---\nthere");
    expect(await sync()).toMatchObject({ wrote: 0, took: 0, questions: [{ id, about: "both", title: "P" }] });
    expect((await get(id))!.body).toBe("here");
    expect(disk.files.get("prompts/p.md")).toContain("there");
    await sync(new Map([[id, how]]));
    await sync();
    expect((await get(id))!.body).toBe(left);
    const own = await readOwn();
    expect(own.entries).toHaveLength(n);
    // The text that lost is still somewhere
    expect(JSON.stringify([own.entries, own.versions])).toContain("there");
    expect(JSON.stringify([own.entries, own.versions])).toContain("here");
    await quiet();
  });
  it("asks when a file is gone, and when an entry is gone", async () => {
    const a = await add("prompt", "A"), b = await add("skill", "B");
    await saveFiles(b, [{ path: "x.sh", bytes: enc("echo") }]);
    await sync();
    disk.files.delete("prompts/a.md");
    await deleteEntry(b);
    expect((await sync()).questions.map((q) => q.about).sort()).toEqual(["gone-folder", "gone-here"]);
    expect(await get(a)).toBeTruthy();
    expect(disk.files.has("skills/b/x.sh")).toBe(true);
    await sync(new Map<string, Answer>([[a, "keep"], [b, "keep"]]));
    expect(disk.files.has("prompts/a.md")).toBe(true);
    expect(await get(b)).toMatchObject({ title: "B" });
    await quiet();
    disk.files.delete("prompts/a.md");
    await deleteEntry(b);
    const r = await sync(new Map<string, Answer>([[a, "delete"], [b, "delete"]]));
    expect(r.deleted[0].entries).toMatchObject([{ id: a }]);
    expect([...disk.files.keys()]).toEqual(["vault.json"]);
    await quiet();
  });
  it("notices a renamed file, a new type, and a file taken out of a skill", async () => {
    const a = await add("prompt", "A", "aaa"), s = await add("skill", "S");
    await saveFiles(s, [{ path: "one.sh", bytes: enc("1") }, { path: "two.sh", bytes: enc("2") }]);
    await sync();
    disk.files.set("prompts/renamed.md", disk.files.get("prompts/a.md")!).delete("prompts/a.md");
    expect(await sync()).toMatchObject({ questions: [], took: 0 });
    expect(base.entries[a].path).toBe("prompts/renamed.md");
    const e = (await get(a))!;
    await saveEntry({ ...e, kind: "workflow" }, e.updated);
    await saveFiles(s, [{ path: "one.sh", bytes: enc("1") }]);
    await sync();
    expect([...disk.files.keys()].sort()).toEqual(["skills/s/SKILL.md", "skills/s/one.sh", "vault.json", "workflows/a.md"]);
    await quiet();
  });
  it("never writes over a file that changed after it was read", async () => {
    const id = await add("prompt", "A", "one");
    await sync();
    await edit(id, "two");
    disk.meanwhile = () => disk.files.set("prompts/a.md", "just typed");
    expect(await sync()).toMatchObject({ wrote: 0, again: true });
    expect(disk.files.get("prompts/a.md")).toBe("just typed");
    expect((await sync()).questions).toMatchObject([{ about: "both" }]);
  });
  it("waits when the entry changed here while it was reading", async () => {
    const id = await add("prompt", "A", "one");
    await sync();
    disk.files.set("prompts/a.md", "---\ntitle: A\n---\nfrom disk");
    disk.meanwhile = () => edit(id, "typed here");
    expect(await sync()).toMatchObject({ took: 0, again: true });
    expect((await get(id))!.body).toBe("typed here");
    expect((await sync()).questions).toMatchObject([{ about: "both" }]);
  });
  it("leaves an emptied or broken file, an unreadable entry and a broken vault.json alone", async () => {
    const a = await add("prompt", "A"), b = await add("prompt", "B");
    await sync();
    disk.files.set("prompts/a.md", "");
    expect(await sync()).toMatchObject({ unread: ["prompts/a.md"], questions: [], wrote: 0 });
    expect(await get(a)).toBeTruthy();
    await deleteEntry(b); // as if it couldn't be read
    expect(await sync(undefined, new Set([b]))).toMatchObject({ questions: [] });
    disk.files.set("vault.json", "<<<<<<< HEAD");
    await expect(sync()).rejects.toThrow("vault.json");
    expect(disk.files.get("vault.json")).toBe("<<<<<<< HEAD");
  });
  it("keeps titles and tags when vault.json is deleted", async () => {
    const id = await add("skill", "Fancy: Title!", "x", { tags: ["t"], collections: ["Work"] });
    await sync();
    disk.files.delete("vault.json");
    expect(await sync()).toMatchObject({ took: 0, questions: [] });
    expect(await get(id)).toMatchObject({ title: "Fancy: Title!", tags: ["t"], collections: ["Work"] });
    expect(disk.files.has("vault.json")).toBe(true);
  });
  it("fills an empty browser from the folder with the same entries, and joins one that has them", async () => {
    const id = await add("skill", "Same", "x", { tags: ["t"] });
    stars = [`mine/entry/${id}`];
    await sync();
    base = emptyBase();
    expect(await sync()).toMatchObject({ took: 0, wrote: 0, questions: [] });
    await changeOwn(emptyOwn);
    base = emptyBase(); stars = [];
    expect(await sync()).toMatchObject({ took: 1 });
    expect(await get(id)).toMatchObject({ title: "Same", tags: ["t"] });
    expect(stars).toEqual([`mine/entry/${id}`]);
    await quiet();
  });
  it("merges favourites both ways", () => {
    expect(mergeFavourites(["a", "b", "c"], ["a", "b", "new"], ["a", "c", "there"])).toEqual(["a", "new", "there"]);
  });

  it("loses no text, whatever happens in whatever order", async () => {
    let seed = 7;
    const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
    const kinds: OwnKind[] = ["prompt", "skill", "command"];
    let n = 0;
    const texts = new Set<string>();
    const word = () => { const w = `w${++n}w`; texts.add(w); return w; };
    for (let step = 0; step < 250; step++) {
      const own = await readOwn();
      const some = own.entries[rnd(own.entries.length || 1)];
      const paths = [...disk.files.keys()].filter((p) => p.endsWith(".md"));
      const path = paths[rnd(paths.length || 1)];
      // What an edit replaces is the user's choice, so only the new text has to survive
      const forget = (t: string) => t.match(/w\d+w/g)?.forEach((w) => { if (![...disk.files].some(([p, x]) => p !== path && x.includes(w)) && !JSON.stringify([own.entries, own.versions]).includes(w)) texts.delete(w); });
      switch (rnd(6)) {
        case 0: await add(kinds[rnd(3)], `T${rnd(5)}`, word()); break;
        case 1: if (some) { const e = (await get(some.id))!; await saveEntry({ ...e, body: word(), title: rnd(4) ? e.title : `T${rnd(5)}` }, e.updated, "edit"); } break;
        case 2: if (path) { forget(disk.files.get(path)!); disk.files.set(path, disk.files.get(path)!.replace(/w\d+w/, word())); } break;
        case 3: disk.files.set(["prompts/n", "skills/n", "commands/n"][rnd(3)].replace("n", `n${step}`) + (rnd(2) ? ".md" : "/SKILL.md"), word()); break;
        case 4: if (path && !rnd(3)) { const t = disk.files.get(path)!; disk.files.delete(path); disk.files.set(path.replace(/[^/]+(\/SKILL)?\.md$/, `r${step}$1.md`), t); } break;
        default: {
          const r = await sync();
          if (r.questions.length && rnd(2)) await sync(new Map(r.questions.map((q) => [q.id, q.about === "both" ? (["mine", "other", "both"] as const)[rnd(3)] : "keep"])));
        }
      }
      const all = JSON.stringify(await readOwn()) + [...disk.files.values()].join();
      // At most 30 versions are kept, so old text may go. The last 40 pieces must all be somewhere
      for (const w of [...texts].slice(-40)) expect(all, `${w} at step ${step}`).toContain(w);
    }
    for (let i = 0; i < 6; i++) { const r = await sync(); if (r.questions.length) await sync(new Map(r.questions.map((q) => [q.id, q.about === "both" ? "both" : "keep"]))); }
    await quiet();
  }, 60_000);
});
