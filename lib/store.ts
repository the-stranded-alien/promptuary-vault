/**
 * Favourites, personal notes, variable values, recently viewed items and
 * preferences. Kept in this browser's localStorage only. Nothing is uploaded.
 * The user's own entries are in IndexedDB (lib/ownDb.ts); a backup holds both.
 *
 * Storage format is versioned (DATA_VERSION). migrate() upgrades older shapes,
 * and parseBackup() validates anything that comes from a file.
 */

import { emptyOwn, packOwn, unpackOwn, type OwnData, type PackedOwn } from "./own";
import { APP_VERSION } from "./releases";

export const DATA_KEY = "ai-vault-data";
export const PREFS_KEY = "ai-vault-prefs";
/** Set once the tour was taken or turned down. */
export const TOUR_KEY = "ai-vault-tour";
export const DATA_VERSION = 1;
/** The backup file's own number. 2 added the user's own entries. Every older one still opens. */
export const BACKUP_VERSION = 2;
const MAX_RECENT = 12;
const MAX_NOTE = 20000;

export interface Note { text: string; updated: number }

export interface VaultData {
  version: number;
  favourites: string[];
  notes: Record<string, Note>;
  vars: Record<string, Record<string, string>>;
  recent: string[];
}

export type ThemeChoice = "system" | "light" | "dark";
export interface Prefs {
  theme: ThemeChoice;
  highContrast: boolean;
  view: "preview" | "source" | "split";
  layout: "grid" | "list";
  /** The sidebar on wide screens. */
  sidebar: boolean;
  /** Sections unfolded in the sidebar. */
  navOpen: string[];
  /** Show "Open in Claude" and "Open in ChatGPT" on entries. */
  chatLinks: boolean;
}

export const EMPTY_DATA: VaultData = Object.freeze({ version: DATA_VERSION, favourites: [], notes: {}, vars: {}, recent: [] }) as VaultData;
export const DEFAULT_PREFS: Prefs = Object.freeze({ theme: "system", highContrast: false, view: "preview", layout: "grid", sidebar: true, navOpen: [], chatLinks: true }) as Prefs;

/* ── Validation and migration (pure, tested) ─────────────────────────── */

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const KEY = /^[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9-]+$/;

/** Accepts anything and returns clean VaultData, dropping what doesn't fit. */
export function migrate(raw: unknown): VaultData {
  if (!isObj(raw)) return { ...EMPTY_DATA, notes: {}, vars: {}, favourites: [], recent: [] };
  const favourites = Array.isArray(raw.favourites) ? [...new Set(raw.favourites.filter((k): k is string => typeof k === "string" && KEY.test(k)))] : [];
  const recent = Array.isArray(raw.recent) ? [...new Set(raw.recent.filter((k): k is string => typeof k === "string" && KEY.test(k)))].slice(0, MAX_RECENT) : [];
  const notes: Record<string, Note> = {};
  if (isObj(raw.notes)) {
    for (const [k, v] of Object.entries(raw.notes)) {
      if (!KEY.test(k)) continue;
      // Version 0 stored plain strings.
      if (typeof v === "string" && v.trim()) notes[k] = { text: v.slice(0, MAX_NOTE), updated: 0 };
      else if (isObj(v) && typeof v.text === "string" && v.text.trim()) notes[k] = { text: v.text.slice(0, MAX_NOTE), updated: Number(v.updated) || 0 };
    }
  }
  const vars: Record<string, Record<string, string>> = {};
  if (isObj(raw.vars)) {
    for (const [k, v] of Object.entries(raw.vars)) {
      if (!KEY.test(k) || !isObj(v)) continue;
      const clean: Record<string, string> = {};
      for (const [name, value] of Object.entries(v)) if (/^[A-Z][A-Z0-9_]*$/.test(name) && typeof value === "string" && value) clean[name] = value.slice(0, 4000);
      if (Object.keys(clean).length) vars[k] = clean;
    }
  }
  return { version: DATA_VERSION, favourites, notes, vars, recent };
}

const prefersContrast = () => typeof matchMedia === "function" && matchMedia("(prefers-contrast: more)").matches;

export function migratePrefs(saved: unknown): Prefs {
  const raw = isObj(saved) ? saved : {};
  return {
    theme: raw.theme === "light" || raw.theme === "dark" ? raw.theme : "system",
    highContrast: raw.highContrast === undefined ? prefersContrast() : raw.highContrast === true,
    view: raw.view === "source" || raw.view === "split" ? raw.view : "preview",
    layout: raw.layout === "list" ? "list" : "grid",
    sidebar: raw.sidebar !== false,
    navOpen: Array.isArray(raw.navOpen) ? [...new Set(raw.navOpen.filter((s): s is string => typeof s === "string"))].slice(0, 40) : [],
    chatLinks: raw.chatLinks !== false,
  };
}

export interface Backup {
  app: "promptuary-ai-vault";
  version: number;
  appVersion: string;
  createdAt: string;
  counts: { entries: number; favourites: number; notes: number; blanks: number };
  data: VaultData;
  own: PackedOwn;
}

export function makeBackup(data: VaultData, now = new Date(), own: OwnData = emptyOwn()): Backup {
  const clean = migrate(data);
  return {
    app: "promptuary-ai-vault", version: BACKUP_VERSION, appVersion: APP_VERSION, createdAt: now.toISOString(),
    counts: { entries: own.entries.length, favourites: clean.favourites.length, notes: Object.keys(clean.notes).length, blanks: Object.keys(clean.vars).length },
    data: clean,
    own: packOwn(own),
  };
}

/** Today in the reader's own time zone, for file names. */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "2 entries of your own, 3 favourites, 1 note": what's saved here or in a backup. Empty when there's nothing. */
export function describe(d: VaultData, own = 0): string {
  const n = (count: number, one: string, many = `${one}s`) => (count ? `${count} ${count === 1 ? one : many}` : "");
  return [n(own, "entry of your own", "entries of your own"), n(d.favourites.length, "favourite"), n(Object.keys(d.notes).length, "note"), n(Object.keys(d.vars).length, "entry with filled-in blanks", "entries with filled-in blanks")].filter(Boolean).join(", ");
}

/** Parses a backup file. Throws an Error with a user-facing message when it can't be used. */
export interface FoundBackup { data: VaultData; own: OwnData; /** Parts that couldn't be read. */ skipped: number; at: string | null }

export function parseBackup(text: string): FoundBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("This file isn't valid JSON. Choose a backup from AI Vault.");
  }
  if (!isObj(raw) || raw.app !== "promptuary-ai-vault" || !isObj(raw.data)) {
    throw new Error("This file isn't an AI Vault backup. Choose a file made in Settings → Storage.");
  }
  if (typeof raw.version === "number" && raw.version > BACKUP_VERSION) {
    throw new Error("This backup comes from a newer AI Vault. Reload the page to update, then try again.");
  }
  const at = raw.createdAt ?? raw.exportedAt; // 1.0 called it exportedAt
  return { data: migrate(raw.data), ...unpackOwn(raw.own), at: typeof at === "string" && !Number.isNaN(Date.parse(at)) ? at : null };
}

/** Import never deletes: favourites are combined and the newer of two notes wins. */
export function mergeData(current: VaultData, incoming: VaultData): VaultData {
  const notes = { ...current.notes };
  for (const [k, n] of Object.entries(incoming.notes)) if (!notes[k] || n.updated > notes[k].updated) notes[k] = n;
  const vars = { ...current.vars };
  for (const [k, v] of Object.entries(incoming.vars)) vars[k] = { ...v, ...current.vars[k] };
  return {
    version: DATA_VERSION,
    favourites: [...new Set([...current.favourites, ...incoming.favourites])],
    notes,
    vars,
    recent: [...new Set([...current.recent, ...incoming.recent])].slice(0, MAX_RECENT),
  };
}

export function pushRecent(recent: string[], key: string): string[] {
  return [key, ...recent.filter((k) => k !== key)].slice(0, MAX_RECENT);
}

/* ── The live store (localStorage + cross-tab sync) ─────────────────── */

type Listener = () => void;

const UNREADABLE = "-unreadable";

/** What can't be read is set aside, never replaced by an empty list. The same goes for data from a newer version. */
function read<T>(key: string, fix: (raw: unknown) => T): T {
  let text: string | null = null;
  try {
    text = localStorage.getItem(key);
    if (!text) return fix(null);
    const raw: unknown = JSON.parse(text);
    if (isObj(raw) && typeof raw.version === "number" && raw.version > DATA_VERSION) write(key + UNREADABLE, text, true);
    return fix(raw);
  } catch {
    if (text) write(key + UNREADABLE, text, true);
    return fix(null);
  }
}

/** Saved data that couldn't be read, as it was. Null when all is well. */
export function setAside(): string | null {
  try { return localStorage.getItem(DATA_KEY + UNREADABLE); } catch { return null; }
}
export function forgetSetAside() { try { localStorage.removeItem(DATA_KEY + UNREADABLE); } catch { /* blocked */ } }

/** Small values of their own: the last version seen here and the last backup. */
export const LAST_VERSION_KEY = "ai-vault-last-version";
export const LAST_BACKUP_KEY = "ai-vault-last-backup";
export function readSmall(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }
export function writeSmall(key: string, value: string) { write(key, value, true); }

function write(key: string, value: unknown, asText = false): boolean {
  try {
    localStorage.setItem(key, asText ? String(value) : JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function createStore<T>(key: string, fix: (raw: unknown) => T, fallback: T) {
  let value = fallback;
  let loaded = false;
  const listeners = new Set<Listener>();
  const emit = () => listeners.forEach((l) => l());
  let unsaved = false; // the browser refused the last save: what's on screen is newer than what's stored

  function ensure() {
    if (!loaded && typeof window !== "undefined") {
      loaded = true;
      value = read(key, fix);
      window.addEventListener("storage", (e) => {
        if (e.key !== key && e.key !== null) return;
        value = read(key, fix);
        emit();
      });
    }
  }

  return {
    get(): T {
      ensure();
      return value;
    },
    server(): T {
      return fallback;
    },
    /** Returns false when the browser refused to save (storage full or blocked). */
    set(next: T | ((prev: T) => T)): boolean {
      ensure();
      if (!unsaved) value = read(key, fix); // another tab may have saved a moment ago
      value = typeof next === "function" ? (next as (p: T) => T)(value) : next;
      unsaved = !write(key, value);
      emit();
      return !unsaved;
    },
    subscribe(l: Listener) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export const dataStore = createStore<VaultData>(DATA_KEY, migrate, EMPTY_DATA);
export const prefsStore = createStore<Prefs>(PREFS_KEY, migratePrefs, DEFAULT_PREFS);
