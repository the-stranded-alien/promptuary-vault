/**
 * The user's own data: favourites, personal notes, variable values, recently
 * viewed items and preferences. Kept in this browser's localStorage only.
 * Nothing is uploaded.
 *
 * Storage format is versioned (DATA_VERSION). migrate() upgrades older shapes,
 * and parseBackup() validates anything that comes from a file.
 */

export const DATA_KEY = "ai-vault-data";
export const PREFS_KEY = "ai-vault-prefs";
export const DATA_VERSION = 1;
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
  view: "preview" | "source";
}

export const EMPTY_DATA: VaultData = Object.freeze({ version: DATA_VERSION, favourites: [], notes: {}, vars: {}, recent: [] }) as VaultData;
export const DEFAULT_PREFS: Prefs = Object.freeze({ theme: "system", highContrast: false, view: "preview" }) as Prefs;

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

export function migratePrefs(raw: unknown): Prefs {
  if (!isObj(raw)) return { ...DEFAULT_PREFS };
  return {
    theme: raw.theme === "light" || raw.theme === "dark" ? raw.theme : "system",
    highContrast: raw.highContrast === true,
    view: raw.view === "source" ? "source" : "preview",
  };
}

export interface Backup {
  app: "promptuary-ai-vault";
  version: number;
  exportedAt: string;
  data: VaultData;
}

export function makeBackup(data: VaultData, now = new Date()): Backup {
  return { app: "promptuary-ai-vault", version: DATA_VERSION, exportedAt: now.toISOString(), data: migrate(data) };
}

/** Parses a backup file. Throws an Error with a user-facing message when it can't be used. */
export function parseBackup(text: string): VaultData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("This file isn't valid JSON. Choose a backup exported from AI Vault.");
  }
  if (!isObj(raw) || raw.app !== "promptuary-ai-vault" || !isObj(raw.data)) {
    throw new Error("This file isn't an AI Vault backup. Choose a file exported from Settings → Storage.");
  }
  if (typeof raw.version === "number" && raw.version > DATA_VERSION) {
    throw new Error("This backup comes from a newer AI Vault. Reload the page to update, then try again.");
  }
  return migrate(raw.data);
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

function read<T>(key: string, fix: (raw: unknown) => T, fallback: T): T {
  try {
    const text = localStorage.getItem(key);
    return text ? fix(JSON.parse(text)) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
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

  function ensure() {
    if (!loaded && typeof window !== "undefined") {
      loaded = true;
      value = read(key, fix, fallback);
      window.addEventListener("storage", (e) => {
        if (e.key !== key) return;
        value = read(key, fix, fallback);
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
      value = typeof next === "function" ? (next as (p: T) => T)(value) : next;
      emit();
      return write(key, value);
    },
    subscribe(l: Listener) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export const dataStore = createStore<VaultData>(DATA_KEY, migrate, EMPTY_DATA);
export const prefsStore = createStore<Prefs>(PREFS_KEY, migratePrefs, DEFAULT_PREFS);
