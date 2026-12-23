import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import pkg from "../package.json";
import { isUpdate } from "@/lib/pwa";
import { APP_VERSION, RELEASES } from "@/lib/releases";
import { emptyOwn } from "@/lib/own";
import { DATA_VERSION, describe as describe_, makeBackup, mergeData, migrate, migratePrefs, parseBackup, pushRecent } from "@/lib/store";

describe("migrate", () => {
  it("returns empty data for junk", () => {
    expect(migrate(null)).toEqual({ version: DATA_VERSION, favourites: [], notes: {}, vars: {}, recent: [] });
  });
  it("drops bad keys and duplicates, and upgrades plain-string notes", () => {
    const d = migrate({
      favourites: ["prompts/coding/debug", "prompts/coding/debug", "../evil", 4],
      notes: { "prompts/coding/debug": "old note", "skills/x/y": { text: "new", updated: 5 }, "bad key": "x", "a/b/c": { text: "  " } },
      vars: { "a/b/c": { NAME: "v", lower: "x", EMPTY: "" } },
    });
    expect(d.favourites).toEqual(["prompts/coding/debug"]);
    expect(d.notes).toEqual({ "prompts/coding/debug": { text: "old note", updated: 0 }, "skills/x/y": { text: "new", updated: 5 } });
    expect(d.vars).toEqual({ "a/b/c": { NAME: "v" } });
  });
});

describe("prefs", () => {
  it("falls back to defaults", () => expect(migratePrefs({ theme: "neon", view: "x" })).toEqual({ theme: "system", highContrast: false, view: "preview", layout: "grid", sidebar: true, navOpen: [], chatLinks: true }));
});

describe("backups", () => {
  const data = migrate({ favourites: ["a/b/c"], notes: { "a/b/c": { text: "mine", updated: 10 } } });

  it("round-trips", () => {
    expect(parseBackup(JSON.stringify(makeBackup(data, new Date("2026-12-23T10:00:00Z"))))).toEqual({ data, own: emptyOwn(), skipped: 0, at: "2026-12-23T10:00:00.000Z" });
  });
  it("reads backups from 1.0, and says what is inside", () => {
    const old = parseBackup(JSON.stringify({ app: "promptuary-ai-vault", version: 1, exportedAt: "2026-12-22T10:00:00.000Z", data }));
    expect(old).toEqual({ data, own: emptyOwn(), skipped: 0, at: "2026-12-22T10:00:00.000Z" });
    expect(describe_(old.data)).toBe("1 favourite, 1 note");
    expect(makeBackup(data)).toMatchObject({ appVersion: APP_VERSION, counts: { entries: 0, favourites: 1, notes: 1, blanks: 0 } });
  });
  it("explains what's wrong with a bad file", () => {
    expect(() => parseBackup("{")).toThrow(/isn't valid JSON/);
    expect(() => parseBackup('{"app":"other"}')).toThrow(/isn't an AI Vault backup/);
    expect(() => parseBackup(JSON.stringify({ ...makeBackup(data), version: 99 }))).toThrow(/newer AI Vault/);
  });
  it("merges without deleting, keeping the newer note", () => {
    const incoming = migrate({ favourites: ["d/e/f"], notes: { "a/b/c": { text: "older", updated: 5 }, "d/e/f": { text: "x", updated: 1 } } });
    const merged = mergeData(data, incoming);
    expect(merged.favourites).toEqual(["a/b/c", "d/e/f"]);
    expect(merged.notes["a/b/c"].text).toBe("mine");
    expect(merged.notes["d/e/f"].text).toBe("x");
  });
});

describe("recent", () => {
  it("moves a key to the front and caps the list", () => {
    let r: string[] = [];
    for (let i = 0; i < 20; i++) r = pushRecent(r, `a/b/c${i}`);
    r = pushRecent(r, "a/b/c15");
    expect(r[0]).toBe("a/b/c15");
    expect(r).toHaveLength(12);
    expect(new Set(r).size).toBe(12);
  });
});

describe("versions", () => {
  it("has the same number everywhere, and at most four notes each", () => {
    expect([pkg.version, RELEASES[0].version]).toEqual([APP_VERSION, APP_VERSION]);
    for (const r of RELEASES) expect(r.notes.length).toBeLessThanOrEqual(4);
  });
  it("shows what's new after an update, and never to a new visitor", () => {
    expect(isUpdate("1.1.0", null, false)).toBe(false);
    expect(isUpdate("1.1.0", null, true)).toBe(true);
    expect(isUpdate("1.1.0", "1.0.0", true)).toBe(true);
    expect(isUpdate("1.1.0", "1.1.0", true)).toBe(false);
  });
});

/** Never edit the fixture: it is what 1.1.1 left in people's browsers. */
describe("data saved by 1.1.1", () => {
  const read = (f: string) => fs.readFileSync(path.resolve(__dirname, "..", f), "utf-8");
  const old = JSON.parse(read("tests/fixtures/data-1.1.1.json"));

  it("opens with nothing lost", () => {
    const now = migrate(old);
    for (const k of ["favourites", "notes", "vars", "recent"] as const) expect(now[k]).toEqual(old[k]);
  });
  it("restores from a 1.1.1 backup with nothing lost", () => {
    const { data } = parseBackup(JSON.stringify({ app: "promptuary-ai-vault", version: 1, appVersion: "1.1.1", createdAt: "2026-12-23T10:00:00.000Z", counts: { favourites: 3, notes: 2, blanks: 1 }, data: old }));
    for (const k of ["favourites", "notes", "vars", "recent"] as const) expect(data[k]).toEqual(old[k]);
  });
  it("still points at entries that exist", () => {
    const keys = new Set<string>();
    for (const s of JSON.parse(read("config/resources.json")).sections) for (const c of s.categories) for (const i of c.items) keys.add(`${s.id}/${c.id}/${i.id}`);
    for (const k of [...old.favourites, ...Object.keys(old.notes), ...Object.keys(old.vars), ...old.recent]) expect(keys, k).toContain(k);
  });
});
