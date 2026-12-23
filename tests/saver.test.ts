import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { changesOnly, diffLines } from "@/lib/diff";
import { blankEntry, hrefOf, mineSection, slug } from "@/lib/mine";
import { emptyOwn } from "@/lib/own";
import { changeOwn, deleteEntry, readOwn, saveEntry } from "@/lib/ownDb";
import { DRAFT_PREFIX, createSaver, recoverDrafts } from "@/lib/saver";

/** Enough of localStorage: its keys are its own properties, as in a browser. */
class Storage { [k: string]: unknown; getItem(k: string) { return Object.hasOwn(this, k) ? this[k] : null; } setItem(k: string, v: string) { this[k] = v; } removeItem(k: string) { delete this[k]; } }
beforeEach(async () => { vi.stubGlobal("localStorage", new Storage()); await changeOwn(emptyOwn); });

const draft = (body: string) => ({ ...blankEntry(crypto.randomUUID(), "prompt"), title: "T", body });
const bodies = async () => (await readOwn()).entries.map((e) => e.body).sort();

describe("saver", () => {
  it("saves the newest text once, and says so", async () => {
    const e = draft("");
    const s = createSaver(e.id, null);
    for (const body of ["a", "ab", "abc"]) s.change({ ...e, body });
    expect(s.get().status).toBe("saving");
    expect(await s.flush()).toBe(true);
    expect(s.get().status).toBe("saved");
    expect(await bodies()).toEqual(["abc"]);
  });
  it("saves what's typed while a save is running", async () => {
    const e = draft("one");
    const s = createSaver(e.id, null);
    s.change(e);
    const first = s.flush();
    s.change({ ...e, body: "two" });
    await first;
    await s.flush();
    expect(await bodies()).toEqual(["two"]);
  });
  it.each([["mine", ["mine"]], ["other", ["theirs"]], ["both", ["mine", "theirs"]]] as const)("conflict, answered with %s", async (how, left) => {
    const e = draft("start");
    const first = await saveEntry(e, null);
    if (!first.ok) throw new Error();
    const s = createSaver(e.id, first.entry.updated);
    await saveEntry({ ...e, body: "theirs" }, first.entry.updated);
    s.change({ ...e, body: "mine" });
    expect(await s.flush()).toBe(false);
    expect(s.get()).toMatchObject({ status: "conflict", other: { body: "theirs" } });
    await s.resolve(how);
    expect(s.get().status).toBe("saved");
    expect(await bodies()).toEqual(left);
  });
  it("keeps my text when it was deleted in another tab", async () => {
    const e = draft("start");
    const first = await saveEntry(e, null);
    const s = createSaver(e.id, first.ok ? first.entry.updated : null);
    await deleteEntry(e.id);
    s.change({ ...e, body: "mine" });
    await s.flush();
    expect(s.get()).toEqual({ status: "conflict", other: null });
    await s.resolve("mine");
    expect(await bodies()).toEqual(["mine"]);
  });
});

describe("drafts from a closed page", () => {
  const leave = (e: ReturnType<typeof draft>, base: string | null) => localStorage.setItem(DRAFT_PREFIX + e.id, JSON.stringify({ entry: e, base }));
  it("are saved on the next start, once", async () => {
    const e = draft("typed last");
    leave(e, null);
    expect(await recoverDrafts()).toEqual(["T"]);
    expect(await recoverDrafts()).toEqual([]);
    expect(await bodies()).toEqual(["typed last"]);
  });
  it("say nothing when the save had worked after all", async () => {
    const e = draft("same");
    await saveEntry(e, null);
    leave(e, null);
    expect(await recoverDrafts()).toEqual([]);
    expect(await bodies()).toEqual(["same"]);
  });
  it("become a copy when the entry changed since", async () => {
    const e = draft("theirs");
    await saveEntry(e, null);
    leave({ ...e, body: "mine" }, "2020-01-01T00:00:00.000Z");
    await recoverDrafts();
    expect((await readOwn()).entries.map((x) => x.title).sort()).toEqual(["T", "T (recovered)"]);
  });
  it("stay when they can't be read", async () => {
    localStorage.setItem(`${DRAFT_PREFIX}x`, "{broken");
    expect(await recoverDrafts()).toEqual([]);
    expect(localStorage.getItem(`${DRAFT_PREFIX}x`)).toBe("{broken");
  });
});

describe("showing them", () => {
  it("names files and links", () => {
    expect([slug("PR Review, v2!"), slug("Prüfung"), slug("日本語")]).toEqual(["pr-review-v2", "prufung", "untitled"]);
    expect([hrefOf("mine/entry/abc"), hrefOf("prompts/coding/debug")]).toEqual(["/mine/entry/?id=abc", "/prompts/coding/debug/"]);
    expect(mineSection([draft("Hi {{NAME}}")]).categories).toMatchObject([{ id: "prompt", items: [{ vars: ["NAME"], sectionId: "mine" }] }]);
  });
  it("compares versions", () => {
    const d = diffLines("a\nb\nc\nd\ne\nf\ng", "a\nb\nc\nd\ne\nF\ng");
    expect(d.filter((l) => l.type !== "same")).toEqual([{ type: "del", text: "f" }, { type: "add", text: "F" }]);
    expect(changesOnly(d).map((l) => l?.text)).toEqual(["d", "e", "f", "F", "g"]);
    expect(changesOnly(diffLines("x", "x"))).toEqual([]);
  });
});
