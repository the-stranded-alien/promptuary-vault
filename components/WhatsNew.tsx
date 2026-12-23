"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import { X, Zap } from "@/icons";
import { isUpdate } from "@/lib/pwa";
import { APP_VERSION, RELEASES } from "@/lib/releases";
import { DATA_KEY, LAST_VERSION_KEY, PREFS_KEY, readSmall, writeSmall } from "@/lib/store";
import { useVault } from "./VaultProvider";

// Read as this file loads, before anything is saved. 1.0 didn't save its version,
// so people who have favourites or settings have used an older one.
const updated = typeof window !== "undefined"
  && isUpdate(APP_VERSION, readSmall(LAST_VERSION_KEY), readSmall(DATA_KEY) !== null || readSmall(PREFS_KEY) !== null);

/** One quiet card, the first time AI Vault opens after an update. */
export function WhatsNew() {
  const { ui } = useVault();
  const show = useSyncExternalStore(() => () => {}, () => updated, () => false);
  const [closed, setClosed] = useState(false);
  useEffect(() => { if (readSmall(LAST_VERSION_KEY) !== APP_VERSION) writeSmall(LAST_VERSION_KEY, APP_VERSION); }, []);
  if (!show || closed || ui.tour) return null; // the tour comes first, this returns after it
  const release = RELEASES[0];
  return (
    <aside className="v-whats-new" aria-labelledby="whats-new">
      <div className="v-whats-new-head">
        <Zap size={18} />
        <h2 id="whats-new">What’s new in {release.version}</h2>
        <button type="button" className="pr-icon-btn" aria-label="Close" data-tooltip="Close" data-tooltip-align="end" onClick={() => setClosed(true)}><X size={14} /></button>
      </div>
      <ul>{release.notes.map((n) => <li key={n}>{n}</li>)}</ul>
      <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={() => { setClosed(true); ui.setSettings("versions"); }}>See all versions</button>
    </aside>
  );
}
