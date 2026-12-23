"use client";

import { useEffect } from "react";
import { downloadText } from "@/lib/formats";
import { readOwn } from "@/lib/ownDb";
import { registerWorker } from "@/lib/pwa";
import { recoverDrafts } from "@/lib/saver";
import { LAST_BACKUP_KEY, dataStore, forgetSetAside, readSmall, setAside, writeSmall } from "@/lib/store";
import { useVault } from "./VaultProvider";

const ASKED_KEY = "ai-vault-backup-asked";
const MONTH = 30 * 24 * 60 * 60 * 1000;

/** What AI Vault says by itself: a new version, saved data it can't read, and a backup once a month. */
export function Notices() {
  const { toast, ui } = useVault();
  const { setSettings } = ui;
  useEffect(() => {
    registerWorker(() => toast({ key: "update", sticky: true, message: "A new version of AI Vault is ready.", action: { label: "Reload", run: () => location.reload() } }));

    void recoverDrafts().then((titles) => { if (titles.length) toast({ key: "recovered", message: titles.length === 1 ? `Your last changes to “${titles[0]}” are saved.` : `Your last changes to ${titles.length} entries are saved.` }); });

    const { notes, favourites } = dataStore.get(); // first: reading is what sets unreadable data aside
    const kept = setAside();
    if (kept) {
      toast({ key: "set-aside", sticky: true, tone: "error", message: "Some saved favourites or notes couldn’t be read. Nothing was deleted.",
        action: { label: "Download them", run: () => { downloadText("ai-vault-unreadable.json", kept, "application/json"); forgetSetAside(); } } });
    }

    const remind = (own: number) => {
      if (!own && !Object.keys(notes).length && favourites.length < 5) return;
      const last = Math.max(Date.parse(readSmall(LAST_BACKUP_KEY) ?? "") || 0, Date.parse(readSmall(ASKED_KEY) ?? "") || 0);
      if (Date.now() - last < MONTH) return;
      writeSmall(ASKED_KEY, new Date().toISOString());
      // The first time only starts the month
      if (last) toast({ key: "backup", sticky: true, message: "It’s been a month since your last backup.", action: { label: "Open Storage", run: () => setSettings("storage") } });
    };
    let live = true;
    void readOwn().then((o) => o.entries.length, () => 0).then((n) => { if (live) remind(n); });
    return () => { live = false; };
  }, [toast, setSettings]);
  return null;
}
