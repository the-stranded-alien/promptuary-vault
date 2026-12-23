/**
 * Keeps the user's entries and a folder in step. Pure of the browser's file access (lib/folder.ts), so it can be tested.
 *
 * It remembers what both sides looked like after the last sync (the base). One side changed: the other follows.
 * Both changed, or something is gone: it asks. It never deletes anything by itself, and it never writes over a
 * file that changed after it was read.
 */
import { DIRS, META_FILE, entryText, findEntries, isReadme, metaText, placeEntries, readMeta, sameBytes, textOf, type MetaEntry, type Placed, type RawFile } from "./files";
import { OWN_KINDS, cleanEntry, versionOf, type OwnData, type OwnEntry, type OwnFile } from "./own";
import { changeOwn, deleteEntry, readOwn } from "./ownDb";

export interface Folder {
  /** What's in the five folders, and vault.json. */
  read(): Promise<RawFile[]>;
  /** Both do nothing and return false when the file no longer holds `expected` (null: there must be no file). */
  write(path: string, bytes: Uint8Array, expected: Uint8Array | null): Promise<boolean>;
  remove(path: string, expected: Uint8Array): Promise<boolean>;
}

export interface SyncBase { entries: Record<string, { path: string; hash: string }>; favourites: string[] }
export const emptyBase = (): SyncBase => ({ entries: {}, favourites: [] });

export interface Question {
  id: string;
  /** Changed on both sides, deleted from the folder, or deleted here. */
  about: "both" | "gone-folder" | "gone-here";
  title: string;
  path: string;
}
export type Answer = "mine" | "other" | "both" | "keep" | "delete";

export interface SyncResult {
  base: SyncBase;
  questions: Question[];
  favourites: string[];
  /** How many went each way. */
  wrote: number;
  took: number;
  /** Something changed while this ran. The next sync picks it up. */
  again: boolean;
  /** Files that belong to an entry but couldn't be read. They're left alone. */
  unread: string[];
  /** What an answer deleted here, for Undo. */
  deleted: OwnData[];
}

const enc = new TextEncoder();
const hex = async (bytes: Uint8Array) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", Uint8Array.from(bytes)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const flat = (s: string) => s.replace(/\s+/g, " ").trim();

/** The same for two copies that mean the same, however the file is laid out. */
async function hashOf(e: OwnEntry, files: { path: string; bytes: Uint8Array }[]): Promise<string> {
  const beside = e.kind === "skill" ? await Promise.all([...files].sort((a, b) => (a.path < b.path ? -1 : 1)).map(async (f) => [f.path, await hex(f.bytes)])) : [];
  return hex(enc.encode(JSON.stringify([e.kind, flat(e.title), e.tags, e.collections, entryText({ ...e, body: e.body.replace(/\r\n?/g, "\n"), extra: e.extra.replace(/\r\n?/g, "\n") }, "x"), beside])));
}

interface OnDisk { path: string; entry: OwnEntry; hash: string; files: RawFile[]; metaId?: string }

/** `known` are files that are entries already, even when they are called README. */
async function readDisk(raw: RawFile[], known = new Set<string>()): Promise<OnDisk[]> {
  const inside = raw.filter((f) => f.path === META_FILE || known.has(f.path) || !isReadme(f.path) || /^skills\/[^/]+\//.test(f.path));
  const at = new Date().toISOString();
  const out: OnDisk[] = [];
  for (const f of findEntries(inside).found) {
    const dir = OWN_KINDS.find((k) => f.source.startsWith(`${DIRS[k]}/`));
    // The folder decides the type. A SKILL.md can only be a skill.
    if (!dir || (dir === "skill") !== /\/skill\.md$/i.test(f.source)) continue;
    const entry = cleanEntry({ ...f, id: crypto.randomUUID(), kind: dir, created: f.created || at, updated: at });
    if (entry) out.push({ path: f.source, entry, hash: await hashOf(entry, f.files), files: f.files, metaId: f.id });
  }
  return out;
}

const withoutKey = <T>(o: Record<string, T>, key: string) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== key));

/** Starred on either side stays, unless a side took the star away since last time. */
export function mergeFavourites(base: string[], here: string[], there: string[]): string[] {
  const gone = base.filter((k) => !here.includes(k) || !there.includes(k));
  return [...new Set([...here, ...there])].filter((k) => !gone.includes(k));
}

/** One sync. `skip` are entries that can't be read here: neither side of them is touched. */
export async function syncOnce(folder: Folder, last: SyncBase, favouritesHere: string[], answers = new Map<string, Answer>(), skip = new Set<string>()): Promise<SyncResult> {
  const own = await readOwn(); // first: when it can't be read, nothing else happens
  const raw = await folder.read();
  const bytesAt = new Map(raw.map((f) => [f.path, f.bytes]));
  const metaBytes = bytesAt.get(META_FILE);
  const meta = metaBytes ? readMeta(textOf(metaBytes) ?? "") : null;
  if (metaBytes && !meta) throw new Error("The file vault.json in this folder can’t be read. Mend it or move it somewhere else, then sync again.");

  const disk = await readDisk(raw, new Set([...Object.values(last.entries).map((b) => b.path), ...Object.keys(meta?.entries ?? {})]));
  const byPath = new Map(disk.map((d) => [d.path, d]));
  const filesOf = (id: string) => own.files.filter((f) => f.entryId === id);
  const here = new Map<string, { entry: OwnEntry; hash: string }>();
  for (const entry of own.entries) here.set(entry.id, { entry, hash: await hashOf(entry, filesOf(entry.id)) });

  // Which file belongs to which entry: where it was, then the id in vault.json, then the same content
  let base = { ...last.entries };
  const there = new Map<string, OnDisk>();
  const free = new Set(disk);
  const pair = (id: string, d: OnDisk) => { there.set(id, d); free.delete(d); };
  for (const [id, b] of Object.entries(base)) {
    const d = byPath.get(b.path), mine = here.get(id)?.entry;
    if (!d || !free.has(d)) continue;
    // A SKILL.md or command can't say its title and tags. Without vault.json, that isn't a change to them.
    if (!d.metaId && mine && mine.kind === d.entry.kind && (mine.kind === "skill" || mine.kind === "command")) {
      d.entry = { ...d.entry, title: mine.title, tags: mine.tags, collections: mine.collections };
      d.hash = await hashOf(d.entry, d.files);
    }
    pair(id, d);
  }
  for (const d of [...free]) if (d.metaId && /^[0-9a-f-]{36}$/.test(d.metaId) && !there.has(d.metaId)) pair(d.metaId, d);
  for (const d of [...free]) {
    const same = [...here].find(([id, h]) => !there.has(id) && h.hash === d.hash)?.[0] ?? Object.keys(base).find((id) => !there.has(id) && base[id].hash === d.hash);
    pair(same ?? d.entry.id, d);
  }

  const busy = [...bytesAt.keys()].flatMap((p) => { const m = /^skills\/[^/]+\//.exec(p); return m ? [p, `${m[0]}SKILL.md`] : [p]; });
  const keep = new Map([...Object.entries(base).map(([id, b]) => [id, b.path] as const), ...[...there].map(([id, d]) => [id, d.path] as const)]);
  const place = (entries: OwnEntry[], files: OwnFile[]) => placeEntries({ entries, files }, keep, busy);
  const placed = new Map(place(own.entries, own.files).map((p) => [p.id, p]));

  const result: SyncResult = { base: last, questions: [], favourites: favouritesHere, wrote: 0, took: 0, again: false, unread: [], deleted: [] };
  const take: { id: string; seen: string | null; from: OnDisk; copy?: boolean }[] = [];
  const give: { p: Placed; was: OnDisk | undefined; hash: string }[] = [];
  const drop: OnDisk[] = [];
  const history: { id: string; from: OnDisk }[] = [];
  const remove: string[] = [];
  const settled = new Map<string, MetaEntry>(); // path → what vault.json says about it
  const asIs = (d: OnDisk) => { const m = meta?.entries[d.path]; if (m) settled.set(d.path, m); };

  for (const id of new Set([...Object.keys(base), ...here.keys(), ...there.keys()])) {
    const h = here.get(id), d = there.get(id), b = base[id]?.hash, answer = answers.get(id);
    if (skip.has(id)) { if (d) asIs(d); continue; }
    if (h && !d && b && bytesAt.has(base[id].path)) { result.unread.push(base[id].path); const m = meta?.entries[base[id].path]; if (m) settled.set(base[id].path, m); continue; }
    if (h && d) {
      const p = placed.get(id)!;
      if (h.hash === d.hash && p.path === d.path) { base[id] = { path: d.path, hash: h.hash }; settled.set(d.path, p.meta); }
      else if (d.hash === b || h.hash === d.hash) give.push({ p, was: d, hash: h.hash });
      else if (h.hash === b || answer === "other") take.push({ id, seen: h.entry.updated, from: d });
      else if (answer === "mine") { history.push({ id, from: d }); give.push({ p, was: d, hash: h.hash }); }
      else if (answer === "both") { take.push({ id: crypto.randomUUID(), seen: null, from: d, copy: true }); give.push({ p, was: d, hash: h.hash }); }
      else { result.questions.push({ id, about: "both", title: h.entry.title, path: d.path }); asIs(d); }
    } else if (h) {
      if (!b || answer === "keep") give.push({ p: placed.get(id)!, was: undefined, hash: h.hash });
      else if (answer === "delete") remove.push(id);
      else result.questions.push({ id, about: "gone-folder", title: h.entry.title, path: base[id].path });
    } else if (d) {
      if (!b || answer === "keep") take.push({ id, seen: null, from: d });
      else if (answer === "delete") drop.push(d);
      else { result.questions.push({ id, about: "gone-here", title: d.entry.title, path: d.path }); asIs(d); }
    } else if (!bytesAt.has(base[id].path)) base = withoutKey(base, id);
  }

  /* From the folder to here, in one go. An entry that changed since it was read waits for the next sync. */
  if (take.length || history.length) {
    const done = new Set<string>();
    await changeOwn((now) => {
      done.clear();
      const next: OwnData = { entries: [...now.entries], files: [...now.files], versions: [...now.versions] };
      for (const t of take) {
        const old = now.entries.find((e) => e.id === t.id);
        if ((old?.updated ?? null) !== t.seen) continue;
        const at = new Date(Math.max(Date.now(), old ? Date.parse(old.updated) + 1 : 0)).toISOString();
        const from = t.from.entry.from ?? old?.from;
        next.entries = [...next.entries.filter((e) => e.id !== t.id), { ...t.from.entry, ...(from ? { from } : {}), id: t.id, title: t.copy ? `${t.from.entry.title} (from the folder)` : t.from.entry.title, created: old?.created ?? t.from.entry.created, updated: at }];
        next.files = [...next.files.filter((f) => f.entryId !== t.id), ...t.from.files.map((f) => ({ entryId: t.id, path: f.path, bytes: Uint8Array.from(f.bytes) }))];
        if (old) next.versions.push(versionOf(old, "Before a change from the folder", at));
        done.add(t.id);
      }
      for (const x of history) if (now.entries.some((e) => e.id === x.id)) next.versions.push(versionOf({ ...x.from.entry, id: x.id }, "The folder’s copy, before yours replaced it"));
      return next;
    });
    for (const t of take) {
      if (!done.has(t.id)) { result.again = true; asIs(t.from); continue; }
      result.took++;
      if (t.copy) { result.again = true; continue; } // the copy gets its own file next time
      base[t.id] = { path: t.from.path, hash: t.from.hash };
      settled.set(t.from.path, { id: t.id, kind: t.from.entry.kind, title: t.from.entry.title, tags: t.from.entry.tags, collections: t.from.entry.collections, created: here.get(t.id)?.entry.created ?? t.from.entry.created, ...(t.from.entry.from ? { from: t.from.entry.from } : {}) });
    }
    // "Keep both" writes mine over the file only once the copy is safe
    for (const t of take) if (t.copy && !done.has(t.id)) throw new Error("The folder’s copy couldn’t be kept, so nothing was replaced.");
  }

  /* From here to the folder */
  for (const { p, was, hash } of give) {
    const dir = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);
    const before = new Map<string, Uint8Array>(was ? [[was.path, bytesAt.get(was.path)!], ...was.files.map((f) => [dir(was.path) + f.path, f.bytes] as [string, Uint8Array])] : []);
    let ok = true;
    const wanted = [...p.files, { path: p.path, bytes: enc.encode(p.text) }]; // SKILL.md last
    for (const f of wanted) {
      const old = before.get(f.path) ?? null;
      if (!old || !sameBytes(old, f.bytes)) ok = ok && (await folder.write(f.path, f.bytes, old));
    }
    // Files taken out of a skill here, and the old place of an entry whose type changed
    if (ok) for (const [path, bytes] of before) if (!wanted.some((f) => f.path === path)) ok = (await folder.remove(path, bytes)) && ok;
    if (ok) { base[p.id] = { path: p.path, hash }; settled.set(p.path, p.meta); result.wrote++; }
    else { result.again = true; if (was) asIs(was); }
  }

  /* What the user chose to delete */
  for (const d of drop) {
    const dir = d.path.slice(0, d.path.lastIndexOf("/") + 1);
    let ok = await folder.remove(d.path, bytesAt.get(d.path)!);
    if (ok) for (const f of d.files) ok = (await folder.remove(dir + f.path, f.bytes)) && ok;
    const id = [...there].find(([, x]) => x === d)![0];
    if (ok) base = withoutKey(base, id); else { result.again = true; asIs(d); }
  }
  for (const id of remove) { result.deleted.push(await deleteEntry(id)); base = withoutKey(base, id); }

  result.favourites = mergeFavourites(last.favourites, favouritesHere, meta ? meta.favourites : last.favourites);
  const list = metaText([...settled].map(([path, m]) => ({ id: m.id, path, text: "", files: [], meta: m })), result.favourites);
  const next = enc.encode(list);
  const unchanged = metaBytes ? sameBytes(metaBytes, next) : !settled.size && !result.favourites.length;
  if (!unchanged && !(await folder.write(META_FILE, next, metaBytes ?? null))) result.again = true;
  result.base = { entries: base, favourites: result.favourites };
  return result;
}

/** What connecting a folder would do, before anything happens. */
export async function lookAt(folder: Folder): Promise<{ there: number; here: number }> {
  const raw = await folder.read();
  const own = await readOwn();
  return { there: (await readDisk(raw)).length, here: own.entries.length };
}
