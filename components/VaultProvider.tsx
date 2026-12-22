"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { IconStyleContext } from "@/icons";
import { entriesOf, type SearchEntry } from "@/lib/search";
import { dataStore, prefsStore, pushRecent, type Prefs, type VaultData } from "@/lib/store";
import type { CategoryMeta, ItemMeta, SectionMeta, VaultIndex } from "@/lib/types";

export interface Located { item: ItemMeta; section: SectionMeta; category: CategoryMeta }

export interface ToastInput {
  message: string;
  action?: { label: string; run: () => void };
  tone?: "default" | "error";
}
interface Toast extends ToastInput { id: number }

export interface ConfirmInput {
  title: string;
  body: string;
  confirmLabel: string;
  danger?: boolean;
}

export type SettingsTab = "appearance" | "storage" | "about" | "versions";

interface VaultContextValue {
  index: VaultIndex;
  entries: SearchEntry[];
  byKey: Map<string, Located>;
  total: number;
  data: VaultData;
  prefs: Prefs;
  resolvedTheme: "light" | "dark";
  setPrefs: (patch: Partial<Prefs>) => void;
  isFavourite: (key: string) => boolean;
  toggleFavourite: (key: string) => void;
  setNote: (key: string, text: string) => boolean;
  setVars: (key: string, values: Record<string, string>) => void;
  markViewed: (key: string) => void;
  replaceData: (next: VaultData) => boolean;
  toast: (t: ToastInput) => void;
  confirm: (c: ConfirmInput) => Promise<boolean>;
  ui: {
    palette: boolean; setPalette: (open: boolean) => void;
    settings: SettingsTab | null; setSettings: (tab: SettingsTab | null) => void;
    shortcuts: boolean; setShortcuts: (open: boolean) => void;
    drawer: boolean; setDrawer: (open: boolean) => void;
  };
  toasts: Toast[];
  dismissToast: (id: number) => void;
  pendingConfirm: (ConfirmInput & { resolve: (ok: boolean) => void }) | null;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error("useVault must be used inside <VaultProvider>");
  return ctx;
}

function useSystemDark(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
    () => false,
  );
}

export function VaultProvider({ index, children }: { index: VaultIndex; children: ReactNode }) {
  const data = useSyncExternalStore(dataStore.subscribe, dataStore.get, dataStore.server);
  const prefs = useSyncExternalStore(prefsStore.subscribe, prefsStore.get, prefsStore.server);
  const systemDark = useSystemDark();
  const resolvedTheme = prefs.theme === "system" ? (systemDark ? "dark" : "light") : prefs.theme;

  const [palette, setPalette] = useState(false);
  const [settings, setSettings] = useState<SettingsTab | null>(null);
  const [shortcuts, setShortcuts] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<VaultContextValue["pendingConfirm"]>(null);
  const toastId = useRef(0);

  // Theme classes live on <html>. An inline script in the layout sets them before paint.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("no-transitions");
    root.classList.toggle("dark", resolvedTheme === "dark");
    root.classList.toggle("high-contrast", prefs.highContrast);
    root.style.colorScheme = resolvedTheme;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("no-transitions")));
    return () => cancelAnimationFrame(id);
  }, [resolvedTheme, prefs.highContrast]);

  const entries = useMemo(() => entriesOf(index), [index]);
  const byKey = useMemo(() => {
    const map = new Map<string, Located>();
    for (const section of index.sections)
      for (const category of section.categories)
        for (const item of category.items) map.set(item.key, { item, section, category });
    return map;
  }, [index]);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const toast = useCallback((t: ToastInput) => {
    const id = ++toastId.current;
    setToasts((list) => [...list.slice(-2), { ...t, id }]);
    setTimeout(() => dismissToast(id), t.action ? 8000 : 4000);
  }, [dismissToast]);

  const confirm = useCallback((c: ConfirmInput) => new Promise<boolean>((resolve) => {
    setPendingConfirm({ ...c, resolve: (ok) => { setPendingConfirm(null); resolve(ok); } });
  }), []);

  const saveFailed = useCallback(() => {
    toast({ tone: "error", message: "Your browser didn't save that. Storage may be full or blocked; export a backup from Settings → Storage." });
  }, [toast]);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    prefsStore.set((p) => ({ ...p, ...patch }));
  }, []);

  const isFavourite = useCallback((key: string) => data.favourites.includes(key), [data.favourites]);

  const toggleFavourite = useCallback((key: string) => {
    const title = byKey.get(key)?.item.title ?? "Entry";
    const was = dataStore.get().favourites.includes(key);
    const ok = dataStore.set((d) => ({ ...d, favourites: was ? d.favourites.filter((k) => k !== key) : [key, ...d.favourites] }));
    if (!ok) return saveFailed();
    toast({
      message: was ? `“${title}” removed from favourites.` : `“${title}” added to favourites.`,
      action: was ? { label: "Undo", run: () => dataStore.set((d) => ({ ...d, favourites: [key, ...d.favourites.filter((k) => k !== key)] })) } : undefined,
    });
  }, [byKey, toast, saveFailed]);

  const setNote = useCallback((key: string, text: string) => {
    return dataStore.set((d) => {
      const notes = { ...d.notes };
      if (text.trim()) notes[key] = { text, updated: Date.now() };
      else delete notes[key];
      return { ...d, notes };
    });
  }, []);

  const setVars = useCallback((key: string, values: Record<string, string>) => {
    dataStore.set((d) => {
      const vars = { ...d.vars };
      const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== ""));
      if (Object.keys(clean).length) vars[key] = clean;
      else delete vars[key];
      return { ...d, vars };
    });
  }, []);

  const markViewed = useCallback((key: string) => {
    if (dataStore.get().recent[0] === key) return;
    dataStore.set((d) => ({ ...d, recent: pushRecent(d.recent, key) }));
  }, []);

  const replaceData = useCallback((next: VaultData) => dataStore.set(next), []);

  const value: VaultContextValue = {
    index, entries, byKey, total: entries.length, data, prefs, resolvedTheme, setPrefs,
    isFavourite, toggleFavourite, setNote, setVars, markViewed, replaceData, toast, confirm,
    ui: { palette, setPalette, settings, setSettings, shortcuts, setShortcuts, drawer, setDrawer },
    toasts, dismissToast, pendingConfirm,
  };

  return (
    <VaultContext.Provider value={value}>
      <IconStyleContext.Provider value={resolvedTheme === "dark" ? "filled" : "two-tone"}>{children}</IconStyleContext.Provider>
    </VaultContext.Provider>
  );
}
