/**
 * Saves an entry while someone types: half a second after the last change, one save at a time.
 * A change the database hasn't confirmed is also kept in localStorage (`ai-vault-draft-<id>`)
 * when the page goes away, and picked up on the next start.
 */
import { cleanEntry, sameContent, type OwnEntry } from "./own";
import { saveEntry } from "./ownDb";

export const DRAFT_PREFIX = "ai-vault-draft-";
const WAIT = 500;

export interface SaverState {
  status: "idle" | "saving" | "saved" | "failed" | "conflict";
  /** What another tab saved instead. Null when it was deleted there. */
  other: OwnEntry | null;
}

const sameEntry = (a: OwnEntry, b: OwnEntry) =>
  sameContent(a, b) && a.kind === b.kind && a.extra === b.extra && a.collections.join("\n") === b.collections.join("\n");

export function createSaver(id: string, startBase: string | null) {
  let base = startBase;
  let entry: OwnEntry | null = null; // the newest text, when it isn't saved yet
  let flying: OwnEntry | null = null; // on its way to the database
  let busy: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let state: SaverState = { status: "idle", other: null };
  const listeners = new Set<() => void>();
  const set = (next: SaverState) => { state = next; listeners.forEach((l) => l()); };

  const keepDraft = () => { const text = entry ?? flying; try { if (text) localStorage.setItem(DRAFT_PREFIX + id, JSON.stringify({ entry: text, base })); } catch { /* full or blocked */ } };
  const dropDraft = () => { try { localStorage.removeItem(DRAFT_PREFIX + id); } catch { /* blocked */ } };

  async function save(reason?: string) {
    if (busy) await busy;
    if (!entry || state.status === "conflict") return;
    const mine = entry;
    entry = null;
    flying = mine;
    set({ status: "saving", other: null });
    busy = (async () => {
      try {
        const r = await saveEntry(mine, base, reason);
        if (r.ok || (r.conflict && sameEntry(r.conflict, mine))) {
          base = r.ok ? r.entry.updated : r.conflict!.updated;
          if (!entry) dropDraft();
          set({ status: entry ? "saving" : "saved", other: null });
        } else {
          entry ??= mine;
          set({ status: "conflict", other: r.conflict });
        }
      } catch {
        entry ??= mine;
        keepDraft();
        set({ status: "failed", other: null });
      }
    })();
    await busy;
    busy = null;
    flying = null;
  }

  return {
    get: () => state,
    subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
    change(next: OwnEntry) {
      entry = next;
      if (state.status === "conflict") return;
      if (state.status !== "saving") set({ status: "saving", other: null });
      clearTimeout(timer);
      timer = setTimeout(() => void save(), WAIT);
    },
    /** Saves now. Resolves true when nothing is left to save. */
    async flush(reason?: string): Promise<boolean> {
      clearTimeout(timer);
      while (entry && state.status !== "conflict") {
        await save(reason);
        if (state.status === "failed") break;
      }
      if (busy) await busy;
      return !entry;
    },
    /** The page is going away: the database may not finish, localStorage does. */
    leave() { keepDraft(); void this.flush(); },
    /** Another tab changed the entry. True when nothing here is unsaved, so its text can be shown. */
    adopt(stored: OwnEntry): boolean {
      if (entry || busy || state.status === "conflict" || base === null || stored.updated <= base) return false;
      base = stored.updated;
      return true;
    },
    /** Answers a conflict. */
    async resolve(how: "mine" | "other" | "both"): Promise<void> {
      const { other } = state;
      if (how === "both" && entry) {
        const at = new Date().toISOString();
        await saveEntry({ ...entry, id: crypto.randomUUID(), title: `${entry.title} (copy)`, created: at }, null);
      }
      base = other?.updated ?? null;
      if (how !== "mine") { entry = null; dropDraft(); }
      set({ status: how === "mine" ? "saving" : "saved", other: null });
      if (how === "mine") await this.flush("Before keeping the other copy");
    },
  };
}
export type Saver = ReturnType<typeof createSaver>;

/** Saves drafts a closed page left behind. Returns their titles. A draft that can't be saved stays for next time. */
export async function recoverDrafts(): Promise<string[]> {
  let keys: string[] = [];
  try { keys = Object.keys(localStorage).filter((k) => k.startsWith(DRAFT_PREFIX)); } catch { return []; }
  const titles: string[] = [];
  for (const key of keys) {
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? "null") as { entry?: unknown; base?: unknown } | null;
      const entry = cleanEntry(raw?.entry);
      if (!entry) continue; // left where it is
      const r = await saveEntry(entry, typeof raw?.base === "string" ? raw.base : null, "Before unsaved changes were added");
      const already = !r.ok && r.conflict !== null && sameEntry(r.conflict, entry);
      // Changed or deleted somewhere else since: keep both
      if (!r.ok && !already) await saveEntry({ ...entry, id: crypto.randomUUID(), title: `${entry.title} (recovered)` }, null);
      localStorage.removeItem(key);
      if (!already) titles.push(entry.title);
    } catch { /* next time */ }
  }
  return titles;
}
