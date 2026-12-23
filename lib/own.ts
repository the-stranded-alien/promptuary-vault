/**
 * The user's own entries: shapes, checks and merging. Pure, so it can be tested.
 * lib/ownDb.ts keeps them in IndexedDB.
 */

export const OWN_KINDS = ["prompt", "skill", "command", "workflow", "eval"] as const;
export type OwnKind = (typeof OWN_KINDS)[number];

export interface OwnEntry {
  id: string;
  kind: OwnKind;
  title: string;
  description: string;
  body: string;
  tags: string[];
  collections: string[];
  /** Other front matter lines of a skill or command, such as `allowed-tools: Read`, exactly as written. */
  extra: string;
  /** The built-in entry it was copied from. */
  from?: string;
  created: string;
  updated: string;
}

/** A file beside a skill's SKILL.md, such as scripts/check.sh. */
export interface OwnFile { entryId: string; path: string; bytes: Uint8Array<ArrayBuffer> }

/** An entry as it was before a change. */
export interface OwnVersion {
  id: string;
  entryId: string;
  at: string;
  reason: string;
  entry: Pick<OwnEntry, "title" | "description" | "body" | "tags">;
}

export interface OwnData { entries: OwnEntry[]; files: OwnFile[]; versions: OwnVersion[] }
export const emptyOwn = (): OwnData => ({ entries: [], files: [], versions: [] });

export const MAX_VERSIONS = 30;

/** Favourites, notes and blanks point at an own entry with this key. It fits the `a/b/c` form they already use. */
export const ownKey = (id: string) => `mine/entry/${id}`;

/* ── Checks: null means "can't be read", and the caller keeps the original ── */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const isId = (v: unknown): v is string => typeof v === "string" && ID.test(v);
const words = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((t): t is string => typeof t === "string").map((t) => t.trim()).filter(Boolean))] : []);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const time = (v: unknown): string | null => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
const EPOCH = new Date(0).toISOString();

export function cleanEntry(raw: unknown): OwnEntry | null {
  if (!isObj(raw) || !isId(raw.id) || typeof raw.body !== "string" || !OWN_KINDS.includes(raw.kind as OwnKind)) return null;
  const updated = time(raw.updated) ?? EPOCH;
  return {
    id: raw.id, kind: raw.kind as OwnKind, title: text(raw.title).trim() || "Untitled", description: text(raw.description), body: raw.body,
    tags: words(raw.tags), collections: words(raw.collections), extra: text(raw.extra), ...(typeof raw.from === "string" ? { from: raw.from } : {}),
    created: time(raw.created) ?? updated, updated,
  };
}

/** A path inside the skill's own folder, or null when it points anywhere else. */
export function cleanPath(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw || raw.length > 300) return null;
  if (/[\\:\u0000-\u001f]/.test(raw)) return null;
  const parts = raw.split("/");
  return parts.some((p) => !p.trim() || p === "." || p === "..") ? null : raw;
}

export function cleanFile(raw: unknown): OwnFile | null {
  if (!isObj(raw) || !isId(raw.entryId)) return null;
  const path = cleanPath(raw.path);
  // Copied, and compared by name: the bytes can come from another window's memory
  if (!path || Object.prototype.toString.call(raw.bytes) !== "[object Uint8Array]") return null;
  return { entryId: raw.entryId, path, bytes: Uint8Array.from(raw.bytes as Uint8Array) };
}

export function cleanVersion(raw: unknown): OwnVersion | null {
  if (!isObj(raw) || !isId(raw.id) || !isId(raw.entryId) || !isObj(raw.entry) || typeof raw.entry.body !== "string") return null;
  const e = raw.entry;
  return { id: raw.id, entryId: raw.entryId, at: time(raw.at) ?? EPOCH, reason: text(raw.reason), entry: { title: text(e.title), description: text(e.description), body: raw.entry.body, tags: words(e.tags) } };
}

/* ── Changing ────────────────────────────────────────────────────────── */

export const sameContent = (a: OwnEntry, b: OwnEntry): boolean =>
  a.title === b.title && a.description === b.description && a.body === b.body && a.tags.join("\n") === b.tags.join("\n");

export const versionOf = (e: OwnEntry, reason: string, at = new Date().toISOString()): OwnVersion =>
  ({ id: crypto.randomUUID(), entryId: e.id, at, reason, entry: { title: e.title, description: e.description, body: e.body, tags: e.tags } });

/** Newest first, at most 30 for each entry. */
export function trimVersions(list: OwnVersion[]): OwnVersion[] {
  const kept = new Map<string, number>();
  return [...list].sort((a, b) => b.at.localeCompare(a.at)).filter((v) => {
    const n = kept.get(v.entryId) ?? 0;
    kept.set(v.entryId, n + 1);
    return n < MAX_VERSIONS;
  });
}

/**
 * Adds one set to another. Nothing is lost: the newer of two copies wins with its files,
 * and the older one goes into its version history.
 */
export function mergeOwn(current: OwnData, incoming: OwnData, now = new Date().toISOString()): OwnData {
  const entries = new Map(current.entries.map((e) => [e.id, e]));
  const theirs = new Set<string>();
  const extra: OwnVersion[] = [];
  for (const e of incoming.entries) {
    const mine = entries.get(e.id);
    if (!mine || e.updated > mine.updated) { theirs.add(e.id); entries.set(e.id, e); }
    if (mine && !sameContent(mine, e)) extra.push(versionOf(e.updated > mine.updated ? mine : e, "Before adding a backup", now));
  }
  const versions = new Map([...extra, ...current.versions, ...incoming.versions].map((v) => [v.id, v]));
  // An older copy's own files stay beside the newer ones unless both have that path
  const files = new Map<string, OwnFile>();
  const put = (f: OwnFile) => files.set(`${f.entryId}/${f.path}`, f);
  incoming.files.filter((f) => !theirs.has(f.entryId)).forEach(put);
  current.files.forEach(put);
  incoming.files.filter((f) => theirs.has(f.entryId)).forEach(put);
  return tidy({ entries: [...entries.values()], files: [...files.values()], versions: [...versions.values()] });
}

/** Drops files and versions whose entry is gone, and versions over the limit. */
export function tidy(d: OwnData): OwnData {
  const ids = new Set(d.entries.map((e) => e.id));
  return { entries: d.entries, files: d.files.filter((f) => ids.has(f.entryId)), versions: trimVersions(d.versions.filter((v) => ids.has(v.entryId))) };
}

/* ── In a backup: files are written as base64 ────────────────────────── */

export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export interface PackedOwn { entries: OwnEntry[]; files: { entryId: string; path: string; base64: string }[]; versions: OwnVersion[] }

export const packOwn = (d: OwnData): PackedOwn =>
  ({ entries: d.entries, files: d.files.map(({ entryId, path, bytes }) => ({ entryId, path, base64: toBase64(bytes) })), versions: d.versions });

/** Reads what a backup holds. `skipped` counts the parts that couldn't be read. */
export function unpackOwn(raw: unknown): { own: OwnData; skipped: number } {
  if (raw === undefined) return { own: emptyOwn(), skipped: 0 };
  if (!isObj(raw)) return { own: emptyOwn(), skipped: 1 };
  let skipped = 0;
  const all = <T>(list: unknown, clean: (r: unknown) => T | null): T[] => (Array.isArray(list) ? list : []).flatMap((r) => {
    let good: T | null = null;
    try { good = clean(r); } catch { /* counted below */ }
    if (!good) skipped++;
    return good ? [good] : [];
  });
  const own = {
    entries: [...new Map(all(raw.entries, cleanEntry).map((e) => [e.id, e])).values()],
    files: all(raw.files, (f) => (isObj(f) && typeof f.base64 === "string" ? cleanFile({ ...f, bytes: fromBase64(f.base64) }) : null)),
    versions: all(raw.versions, cleanVersion),
  };
  return { own: tidy(own), skipped };
}
