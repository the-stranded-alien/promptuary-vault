/**
 * The folder that is kept in step, and when. Remembered in IndexedDB `ai-vault-folder` (store `kv`, keys
 * `handle` and `base`; permanent names). One tab syncs at a time.
 */
import { canSync, openFolder, permission, pickFolder } from "./folder";
import type { OwnData } from "./own";
import { ownStore } from "./ownDb";
import { dataStore } from "./store";
import { emptyBase, lookAt, syncOnce, type Answer, type Folder, type Question, type SyncBase } from "./sync";

export interface FolderState {
  /** off: none chosen. ask: the browser wants a click before it opens the folder again. */
  status: "loading" | "unsupported" | "off" | "ask" | "syncing" | "synced" | "failed";
  name: string;
  at: string | null;
  questions: Question[];
  unread: string[];
  error: string;
}
const START: FolderState = { status: "loading", name: "", at: null, questions: [], unread: [], error: "" };

let state = START;
const listeners = new Set<() => void>();
const set = (patch: Partial<FolderState>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };

function kv<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("ai-vault-folder", 1);
    req.onupgradeneeded = () => { req.result.createObjectStore("kv"); };
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const tx = req.result.transaction("kv", mode);
      const r = work(tx.objectStore("kv"));
      tx.oncomplete = () => { req.result.close(); resolve(r?.result); };
      tx.onabort = () => { req.result.close(); reject(tx.error); };
    };
  });
}
const get = <T>(key: string) => kv<T>("readonly", (s) => s.get(key) as IDBRequest<T>);

let opened: { handle: FileSystemDirectoryHandle; folder: Folder } | null = null;
let channel: BroadcastChannel | null = null;

async function handle(): Promise<FileSystemDirectoryHandle | null> {
  const h = (await get<FileSystemDirectoryHandle>("handle")) ?? null;
  if (h && !(opened && (await opened.handle.isSameEntry(h).catch(() => false)))) opened = { handle: h, folder: openFolder(h) };
  return h;
}

const said = (e: unknown) => {
  const err = e as Error;
  if (err.name === "NotFoundError") return "The folder can’t be found. It may have been moved, renamed or deleted, or its drive isn’t connected. Your entries are safe here.";
  if (err.name === "NotAllowedError" || err.name === "NoModificationAllowedError") return "The browser isn’t allowed to change this folder.";
  if (err.name === "QuotaExceededError") return "The disk is full.";
  return err.message || "The folder couldn’t be synced.";
};

/** Resolves with what an answer deleted, for Undo. */
export async function syncNow(answers?: Map<string, Answer>): Promise<OwnData[]> {
  if (!canSync()) { set({ status: "unsupported" }); return []; }
  return navigator.locks.request("ai-vault-folder", async () => {
    try {
      const h = await handle();
      if (!h) { set({ ...START, status: "off" }); return []; }
      if (!(await permission(h))) { set({ status: "ask", name: h.name }); return []; }
      if (ownStore.get().status !== "ready") await ownStore.refresh();
      const own = ownStore.get();
      if (own.status !== "ready") throw new Error("Your entries can’t be opened right now, so nothing was synced.");
      set({ status: "syncing", name: h.name, error: "" });
      const base = (await get<SyncBase>("base")) ?? emptyBase();
      const skip = new Set(own.unreadable.map((r) => (r as { id?: string } | null)?.id).filter((x): x is string => typeof x === "string"));
      const before = dataStore.get().favourites;
      const r = await syncOnce(opened!.folder, base, before, answers, skip);
      const at = new Date().toISOString();
      // Only what changed here since: a star given during the sync stays
      const added = r.favourites.filter((k) => !before.includes(k) && /^[^/\s]+\/[^/\s]+\/[^/\s]+$/.test(k)), gone = before.filter((k) => !r.favourites.includes(k));
      if (added.length || gone.length) dataStore.set((d) => ({ ...d, favourites: [...d.favourites.filter((k) => !gone.includes(k)), ...added.filter((k) => !d.favourites.includes(k))] }));
      await kv("readwrite", (s) => { s.put(r.base, "base"); });
      set({ status: "synced", at, questions: r.questions, unread: r.unread });
      if (r.again) soon();
      return r.deleted;
    } catch (e) {
      set({ status: "failed", error: said(e) });
      return [];
    }
  });
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** After a change, once typing pauses. */
export function soon() {
  clearTimeout(timer);
  timer = setTimeout(() => { if (state.status !== "off" && state.status !== "unsupported" && state.status !== "ask") void syncNow(); }, 1500);
}

/** Lets the user pick a folder. Null when they changed their mind. */
export async function choose(): Promise<{ handle: FileSystemDirectoryHandle; there: number; here: number } | null> {
  let h: FileSystemDirectoryHandle;
  try { h = await pickFolder(); } catch (e) { if ((e as Error).name === "AbortError") return null; throw e; }
  if (!(await permission(h, true))) throw new Error("The browser wasn’t allowed to open that folder.");
  return { handle: h, ...(await lookAt(openFolder(h))) };
}

export async function connect(h: FileSystemDirectoryHandle) {
  await navigator.locks.request("ai-vault-folder", async () => {
    const old = await get<FileSystemDirectoryHandle>("handle");
    const same = old ? await old.isSameEntry(h).catch(() => false) : false;
    await kv("readwrite", (s) => { s.put(h, "handle"); if (!same) s.delete("base"); });
  });
  set({ ...START, status: "syncing", name: h.name });
  await syncNow();
  channel?.postMessage("changed");
}

/** Stops. Files in the folder and entries here both stay. */
export async function disconnect() {
  await navigator.locks.request("ai-vault-folder", () => kv("readwrite", (s) => { s.clear(); }));
  opened = null;
  set({ ...START, status: "off" });
  channel?.postMessage("changed");
}

/** Must run in a click. */
export async function allow() {
  const h = await handle();
  if (h && (await permission(h, true))) await syncNow();
}

export const folderStore = {
  get: () => state,
  server: () => START,
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
};

/** Syncs now, after every change here, when the window comes back, and every half minute while it's in view. */
export function startFolder(): () => void {
  if (!canSync()) { set({ status: "unsupported" }); return () => {}; }
  channel = new BroadcastChannel("ai-vault-folder");
  channel.onmessage = () => void syncNow();
  void syncNow();
  const look = () => { if (!document.hidden && state.status !== "off" && state.status !== "ask" && state.status !== "syncing") void syncNow(); };
  const offs = [ownStore.subscribe(soon), dataStore.subscribe(soon)];
  window.addEventListener("focus", look);
  document.addEventListener("visibilitychange", look);
  const every = setInterval(look, 30_000);
  return () => { offs.forEach((off) => off()); window.removeEventListener("focus", look); document.removeEventListener("visibilitychange", look); clearInterval(every); clearTimeout(timer); channel?.close(); channel = null; };
}
