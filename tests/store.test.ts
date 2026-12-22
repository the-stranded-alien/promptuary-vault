import { describe, expect, it } from "vitest";
import { DATA_VERSION, makeBackup, mergeData, migrate, migratePrefs, parseBackup, pushRecent } from "@/lib/store";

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
  it("falls back to defaults", () => expect(migratePrefs({ theme: "neon", view: "x" })).toEqual({ theme: "system", highContrast: false, view: "preview" }));
});

describe("backups", () => {
  const data = migrate({ favourites: ["a/b/c"], notes: { "a/b/c": { text: "mine", updated: 10 } } });

  it("round-trips", () => {
    expect(parseBackup(JSON.stringify(makeBackup(data)))).toEqual(data);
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
