import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { MAX_VERSIONS, cleanEntry, cleanPath, emptyOwn, mergeOwn, ownKey, type OwnEntry } from "@/lib/own";
import { OWN_DB, changeOwn, deleteEntry, ownStore, readFiles, readOwn, readVersions, saveEntry, saveFiles } from "@/lib/ownDb";
import { makeBackup, migrate, parseBackup } from "@/lib/store";

const entry = (over: Partial<OwnEntry> = {}): OwnEntry => ({
  id: crypto.randomUUID(), kind: "skill", title: "Ünïcode “title”", description: "d", body: "Line one\nLine {{TWO}}", tags: ["a"], collections: ["Work"], extra: "allowed-tools: Read",
  created: "2026-12-01T10:00:00.000Z", updated: "2026-12-01T10:00:00.000Z", ...over,
});
const add = async (over: Partial<OwnEntry> = {}) => {
  const r = await saveEntry(entry(over), null);
  if (!r.ok) throw new Error("conflict");
  return r.entry;
};
const bytes = (...n: number[]) => Uint8Array.from(n);
/** Writes a record as it is, the way a broken or newer version might leave it. */
const putRaw = (record: unknown, store = "entries") => new Promise<void>((resolve, reject) => {
  const req = indexedDB.open(OWN_DB);
  req.onsuccess = () => {
    const tx = req.result.transaction(store, "readwrite");
    tx.objectStore(store).put(record);
    tx.oncomplete = () => { req.result.close(); resolve(); };
    tx.onabort = () => reject(tx.error);
  };
});

beforeEach(() => changeOwn(emptyOwn));

describe("own entries: checks", () => {
  it("fills gaps, and refuses what isn't an entry", () => {
    expect(cleanEntry({ ...entry(), title: " ", tags: ["a", "a", 3, " "], created: "?" })).toMatchObject({ title: "Untitled", tags: ["a"], created: "2026-12-01T10:00:00.000Z" });
    for (const bad of [null, [], {}, { ...entry(), id: "x" }, { ...entry(), kind: "virus" }, { ...entry(), body: 4 }]) expect(cleanEntry(bad)).toBeNull();
  });
  it("keeps skill files inside the skill's folder", () => {
    expect(cleanPath("scripts/check.sh")).toBe("scripts/check.sh");
    for (const bad of ["", "/etc/passwd", "../x", "a/../../x", "a//b", "C:\\x", "a\\b", "a/./b", 3]) expect(cleanPath(bad), String(bad)).toBeNull();
  });
  it("has a key that favourites and notes accept", () => {
    const key = ownKey(entry().id);
    expect(migrate({ favourites: [key], notes: { [key]: "n" } })).toMatchObject({ favourites: [key], notes: { [key]: { text: "n" } } });
  });
});

describe("own entries: saving", () => {
  it("saves, edits and keeps what was there before", async () => {
    const one = await add();
    const two = await saveEntry({ ...one, body: "Changed" }, one.updated, "Before a big change");
    expect(two.ok && two.entry.updated > one.updated).toBe(true);
    expect((await readOwn()).entries.map((e) => e.body)).toEqual(["Changed"]);
    expect(await readVersions(one.id)).toMatchObject([{ reason: "Before a big change", entry: { body: one.body } }]);
  });
  it("doesn't overwrite what another tab saved or deleted", async () => {
    const one = await add();
    const theirs = await saveEntry({ ...one, body: "Theirs" }, one.updated);
    expect(await saveEntry({ ...one, body: "Mine" }, one.updated)).toEqual({ ok: false, conflict: theirs.ok && theirs.entry });
    await deleteEntry(one.id);
    expect(await saveEntry({ ...one, body: "Mine" }, one.updated)).toEqual({ ok: false, conflict: null });
    expect((await readOwn()).entries).toEqual([]);
  });
  it("lets only one of two saves at the same moment through", async () => {
    const one = await add();
    const results = await Promise.all(["A", "B"].map((body) => saveEntry({ ...one, body }, one.updated)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });
  it("keeps the newest 30 versions, and not one for every key press", async () => {
    let e = await add();
    for (let i = 0; i < 4; i++) { const r = await saveEntry({ ...e, body: `typing ${i}` }, e.updated); if (r.ok) e = r.entry; }
    expect(await readVersions(e.id)).toHaveLength(1);
    for (let i = 0; i < MAX_VERSIONS + 5; i++) { const r = await saveEntry({ ...e, body: `n${i}` }, e.updated, "x"); if (r.ok) e = r.entry; }
    expect(await readVersions(e.id)).toHaveLength(MAX_VERSIONS);
  });
  it("deletes an entry with its files, and Undo brings all of it back", async () => {
    const one = await add();
    const other = await add({ title: "Other" });
    await saveFiles(one.id, [{ path: "scripts/a.sh", bytes: bytes(0, 255, 10) }]);
    const before = await readOwn();
    const gone = await deleteEntry(one.id);
    expect(await readOwn()).toMatchObject({ entries: [{ id: other.id }], files: [] });
    await changeOwn((now) => mergeOwn(now, gone));
    const after = await readOwn();
    expect(new Set(after.entries)).toEqual(new Set(before.entries));
    expect(after.files).toEqual(before.files);
  });
  it("counts a change to the files as a change to the entry", async () => {
    const one = await add();
    const next = await saveFiles(one.id, [{ path: "a.txt", bytes: bytes(1) }]);
    expect(next.updated > one.updated).toBe(true);
    const old = { entries: [one], files: [{ entryId: one.id, path: "a.txt", bytes: bytes(9) }], versions: [] };
    expect(mergeOwn(old, await readOwn()).files[0].bytes).toEqual(bytes(1));
  });
  it("refuses files that point outside the skill, and keeps the ones it had", async () => {
    const one = await add();
    await saveFiles(one.id, [{ path: "ok.txt", bytes: bytes(1) }]);
    await expect(saveFiles(one.id, [{ path: "../evil", bytes: bytes(1) }])).rejects.toThrow(/can’t be used/);
    expect((await readFiles(one.id)).map((f) => f.path)).toEqual(["ok.txt"]);
  });
  it("undoes the whole change when part of it fails", async () => {
    await add();
    const before = await readOwn();
    await expect(changeOwn(() => { throw new Error("no"); })).rejects.toThrow("no");
    expect(await readOwn()).toEqual(before);
  });
  it("leaves a record it can't read where it is, and says so", async () => {
    const id = crypto.randomUUID();
    await add();
    await putRaw({ id, kind: "from-the-future", body: "keep me" });
    await ownStore.refresh();
    expect(ownStore.get()).toMatchObject({ status: "ready", entries: [{}], unreadable: [{ body: "keep me" }] });
    await expect(saveEntry(entry({ id }), null)).rejects.toThrow(/can’t be read/);
    await putRaw({ entryId: id, path: "keep.txt", bytes: bytes(7) }, "files");
    await changeOwn(emptyOwn);
    await ownStore.refresh();
    expect(ownStore.get().unreadable).toHaveLength(1);
    expect(await readFiles(id)).toHaveLength(1);
  });
});

describe("own entries: backup", () => {
  it("back up, empty the browser, restore: the same data", async () => {
    const one = await add();
    await saveEntry({ ...one, body: "Second" }, one.updated, "Edit");
    await saveFiles(one.id, [{ path: "assets/logo.png", bytes: Uint8Array.from({ length: 20000 }, (_, i) => i % 256) }]);
    const before = await readOwn();
    const file = JSON.stringify(makeBackup(migrate({}), new Date(), before));
    await changeOwn(emptyOwn);
    const found = parseBackup(file);
    expect(found.skipped).toBe(0);
    await changeOwn((now) => mergeOwn(now, found.own));
    expect(await readOwn()).toEqual(before);
  });
  it("adding a backup keeps the newer copy, and the older one as a version", () => {
    const mine = entry({ body: "New", updated: "2026-12-20T10:00:00.000Z" });
    const old = { ...mine, body: "Old", updated: "2026-12-10T10:00:00.000Z" };
    for (const [a, b] of [[mine, old], [old, mine]]) {
      const merged = mergeOwn({ ...emptyOwn(), entries: [a] }, { ...emptyOwn(), entries: [b] });
      expect(merged.entries.map((e) => e.body)).toEqual(["New"]);
      expect(merged.versions.map((v) => v.entry.body)).toEqual(["Old"]);
    }
  });
  it("one bad item doesn't hide the others, and is counted", () => {
    const good = entry();
    const raw = { ...makeBackup(migrate({})), own: { entries: [good, { id: 1 }], files: [{ entryId: good.id, path: "../x", base64: "AA==" }, { entryId: good.id, path: "ok", base64: "%%" }], versions: "no" } };
    const found = parseBackup(JSON.stringify(raw));
    expect(found.own.entries).toEqual([good]);
    expect(found.skipped).toBe(3);
  });
});
