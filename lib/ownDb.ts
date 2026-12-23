/**
 * The user's own entries in IndexedDB, on this device only.
 * Database `ai-vault`: entries (id), files ([entryId, path]), versions (id). These names never change.
 * Every change is one transaction that starts from what is stored now, so two tabs can't overwrite each other.
 */
import { cleanEntry, cleanFile, cleanVersion, sameContent, tidy, trimVersions, versionOf, type OwnData, type OwnEntry, type OwnFile, type OwnVersion } from "./own";

export const OWN_DB = "ai-vault";
const VERSION = 1;
const STORES = ["entries", "files", "versions"] as const;
/** While someone types, a version is kept at most this often. */
const VERSION_EVERY = 5 * 60 * 1000;

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("This browser has no storage for your own entries."));
    const req = indexedDB.open(OWN_DB, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("entries", { keyPath: "id" });
      db.createObjectStore("files", { keyPath: ["entryId", "path"] }).createIndex("entryId", "entryId");
      db.createObjectStore("versions", { keyPath: "id" }).createIndex("entryId", "entryId");
    };
    req.onsuccess = () => {
      const db = req.result;
      // A newer AI Vault in another tab needs to change the database: let go, and open again when needed
      db.onversionchange = () => { db.close(); opening = null; };
      db.onclose = () => { opening = null; };
      resolve(db);
    };
    req.onerror = () => reject(req.error?.name === "VersionError" ? new Error("Your entries were saved by a newer AI Vault. Reload the page to update.") : (req.error ?? new Error("Storage is blocked.")));
  }).catch((e) => { opening = null; throw e; });
  return opening;
}

const ask = <T>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

/** Runs `work` in one transaction. It resolves once everything is on disk; an error undoes all of it. */
async function run<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction) => Promise<T>): Promise<T> {
  const tx = (await open()).transaction(STORES, mode);
  const done = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error ?? new Error("The browser didn’t save it."));
  });
  done.catch(() => {}); // reported below
  let result: T;
  try {
    result = await work(tx);
  } catch (e) {
    try { tx.abort(); } catch { /* already over */ }
    throw e;
  }
  await done;
  return result;
}

const good = <T>(list: unknown[], clean: (r: unknown) => T | null): T[] => list.map(clean).filter((x) => x !== null);

async function readIn(tx: IDBTransaction): Promise<OwnData> {
  const [e, f, v] = await Promise.all(STORES.map((s) => ask(tx.objectStore(s).getAll() as IDBRequest<unknown[]>)));
  const entries = good(e, cleanEntry);
  // Files and versions of an entry that can't be read are left out here, so no change can delete them
  const ids = new Set(entries.map((x) => x.id));
  return { entries, files: good(f, cleanFile).filter((x) => ids.has(x.entryId)), versions: good(v, cleanVersion).filter((x) => ids.has(x.entryId)) };
}

/* ── Reading ─────────────────────────────────────────────────────────── */

/** Everything, for a backup. */
export const readOwn = () => run("readonly", readIn);
export const readFiles = (id: string): Promise<OwnFile[]> =>
  run("readonly", async (tx) => good(await ask(tx.objectStore("files").index("entryId").getAll(id) as IDBRequest<unknown[]>), cleanFile));
/** Newest first. */
export const readVersions = (id: string): Promise<OwnVersion[]> =>
  run("readonly", async (tx) => trimVersions(good(await ask(tx.objectStore("versions").index("entryId").getAll(id) as IDBRequest<unknown[]>), cleanVersion)));

/* ── Changing ────────────────────────────────────────────────────────── */

/** Now, and always later than the last change, even if the clock went back. */
const later = (e: OwnEntry | null) => new Date(Math.max(Date.now(), e ? Date.parse(e.updated) + 1 : 0)).toISOString();

export type Saved = { ok: true; entry: OwnEntry } | { ok: false; conflict: OwnEntry | null };

/**
 * Saves one entry. `base` is the `updated` time of the copy being edited (null for a new entry). When
 * another tab saved or deleted it since, nothing is written and the stored copy comes back as `conflict`.
 * `reason` always keeps a version of what was there; without it one is kept every few minutes.
 */
export async function saveEntry(next: OwnEntry, base: string | null, reason?: string): Promise<Saved> {
  const result = await run<Saved>("readwrite", async (tx) => {
    const store = tx.objectStore("entries");
    const raw: unknown = await ask(store.get(next.id));
    const now = cleanEntry(raw);
    if (raw !== undefined && !now) throw new Error("The saved copy can’t be read, so it wasn’t replaced.");
    if ((now?.updated ?? null) !== base) return { ok: false, conflict: now };
    const entry = cleanEntry({ ...next, updated: later(now) });
    if (!entry) throw new Error("This entry can’t be saved.");
    if (now && !sameContent(now, entry)) {
      const versions = tx.objectStore("versions");
      const old = trimVersions(good(await ask(versions.index("entryId").getAll(entry.id) as IDBRequest<unknown[]>), cleanVersion));
      if (reason || !old[0] || Date.now() - Date.parse(old[0].at) > VERSION_EVERY) {
        const all = [versionOf(now, reason ?? "Edited"), ...old];
        versions.put(all[0]);
        const keep = new Set(trimVersions(all).map((v) => v.id));
        for (const v of all) if (!keep.has(v.id)) versions.delete(v.id);
      }
    }
    store.put(entry);
    return { ok: true, entry };
  });
  if (result.ok) await changed();
  return result;
}

/** Sets a skill's files to exactly these. The entry counts as changed, so a merge knows which copy is newer. */
export async function saveFiles(entryId: string, files: { path: string; bytes: Uint8Array }[]): Promise<OwnEntry> {
  const clean = files.map((f) => cleanFile({ ...f, entryId }));
  if (clean.includes(null)) throw new Error("A file has a name that can’t be used.");
  const saved = await run("readwrite", async (tx) => {
    const entry = cleanEntry(await ask(tx.objectStore("entries").get(entryId)));
    if (!entry) throw new Error("This entry isn’t there any more.");
    const store = tx.objectStore("files");
    for (const k of await ask(store.index("entryId").getAllKeys(entryId))) store.delete(k);
    for (const f of clean) store.put(f);
    const next = { ...entry, updated: later(entry) };
    tx.objectStore("entries").put(next);
    return next;
  });
  await changed();
  return saved;
}

/** Changes everything at once, from what is stored now. Records that can't be read are left alone,
 *  unless `change` brings a good copy with the same id. */
export async function changeOwn(change: (now: OwnData) => OwnData): Promise<void> {
  await run("readwrite", async (tx) => {
    const now = await readIn(tx);
    const next = tidy(change(now));
    const sync = <T>(name: (typeof STORES)[number], before: T[], after: T[], key: (x: T) => IDBValidKey) => {
      const store = tx.objectStore(name);
      const keep = new Set(after.map((x) => JSON.stringify(key(x))));
      for (const x of before) if (!keep.has(JSON.stringify(key(x)))) store.delete(key(x));
      const had = new Set(before);
      for (const x of after) if (!had.has(x)) store.put(x);
    };
    sync("entries", now.entries, next.entries, (e) => e.id);
    sync("files", now.files, next.files, (f) => [f.entryId, f.path]);
    sync("versions", now.versions, next.versions, (v) => v.id);
  });
  await changed();
}

/** Deletes one entry, and returns it with its files and versions, so Undo can put it back with mergeOwn. */
export async function deleteEntry(id: string): Promise<OwnData> {
  let gone: OwnData | null = null;
  await changeOwn((now) => {
    gone = { entries: now.entries.filter((e) => e.id === id), files: now.files.filter((f) => f.entryId === id), versions: now.versions.filter((v) => v.entryId === id) };
    return { ...now, entries: now.entries.filter((e) => e.id !== id) };
  });
  return gone!;
}

/* ── What the screen shows, in step with the other tabs ──────────────── */

export interface OwnState {
  status: "loading" | "ready" | "failed";
  /** Last changed first. */
  entries: OwnEntry[];
  /** Records that couldn't be read. They stay in the database as they are. */
  unreadable: unknown[];
  error: string;
}
const LOADING: OwnState = { status: "loading", entries: [], unreadable: [], error: "" };

let state = LOADING;
let channel: BroadcastChannel | null = null;
let turn = 0;
const listeners = new Set<() => void>();

async function refresh() {
  const mine = ++turn;
  let next: OwnState;
  try {
    const raw = await run("readonly", (tx) => ask(tx.objectStore("entries").getAll() as IDBRequest<unknown[]>));
    next = { status: "ready", entries: good(raw, cleanEntry).sort((a, b) => b.updated.localeCompare(a.updated)), unreadable: raw.filter((r) => !cleanEntry(r)), error: "" };
  } catch (e) {
    // Keep showing what was there: a failed read is not an empty vault
    next = { ...state, status: "failed", error: (e as Error).message || "Storage is blocked." };
  }
  if (mine !== turn) return; // a later read is on its way
  state = next;
  listeners.forEach((l) => l());
}

async function changed() {
  channel?.postMessage("changed");
  await refresh();
}

export const ownStore = {
  get: () => state,
  server: () => LOADING,
  refresh,
  subscribe(l: () => void) {
    if (!listeners.size) {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(OWN_DB);
        channel.onmessage = () => void refresh();
      }
      void refresh();
    }
    listeners.add(l);
    return () => {
      listeners.delete(l);
      if (!listeners.size) { channel?.close(); channel = null; }
    };
  },
};
