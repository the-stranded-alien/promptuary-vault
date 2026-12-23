"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { App, Appearance, CheckCircle, Download, ExternalLink, File, Github, History, Info, Lock, Monitor, Moon, Shield, Storage, Sun, Trash, Upload, type Icon } from "@/icons";
import { downloadText } from "@/lib/formats";
import { install, useInstall } from "@/lib/pwa";
import { emptyOwn, mergeOwn, toBase64 } from "@/lib/own";
import { changeOwn, ownStore, readOwn } from "@/lib/ownDb";
import { APP_VERSION, RELEASES } from "@/lib/releases";
import { EMPTY_DATA, LAST_BACKUP_KEY, describe, localDate, makeBackup, mergeData, migrate, parseBackup, readSmall, writeSmall, type FoundBackup, type ThemeChoice } from "@/lib/store";
import { HUB_URL, REPO_URL } from "./AppShell";
import { FolderSettings } from "./FolderSync";
import { Dialog } from "./ui";
import { useVault, type SettingsTab } from "./VaultProvider";

const TABS: { id: SettingsTab; label: string; icon: Icon }[] = [
  { id: "appearance", label: "Appearance", icon: Appearance },
  { id: "entries", label: "Entries", icon: File },
  { id: "storage", label: "Storage", icon: Storage },
  { id: "app", label: "App", icon: App },
  { id: "versions", label: "Versions", icon: History },
  { id: "about", label: "About", icon: Info },
];

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const size = (n: number) => (n < 1000 ? "less than 1 KB" : n < 1_000_000 ? `${Math.round(n / 1000)} KB` : `${(n / 1_000_000).toFixed(1)} MB`);

function Row({ label, hint, children }: { label: string; hint: ReactNode; children?: ReactNode }) {
  return <div className="v-setting"><div><div className="t">{label}</div><div className="d">{hint}</div></div>{children}</div>;
}

function Switch({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = useId();
  return (
    <div className="v-setting">
      <div><div className="t" id={id}>{label}</div><div className="d" id={`${id}-d`}>{hint}</div></div>
      <button type="button" role="switch" aria-checked={checked} aria-labelledby={id} aria-describedby={`${id}-d`} className="v-switch" onClick={() => onChange(!checked)} />
    </div>
  );
}

const THEMES: { id: ThemeChoice; label: string; icon: Icon }[] = [
  { id: "system", label: "System", icon: Monitor }, { id: "light", label: "Light", icon: Sun }, { id: "dark", label: "Dark", icon: Moon },
];

function AppearancePanel() {
  const { prefs, setPrefs } = useVault();
  return (
    <>
      <fieldset className="v-themes">
        <legend>Theme</legend>
        {THEMES.map(({ id, label, icon: I }) => (
          <label key={id} className="v-theme-card">
            <input type="radio" name="theme" value={id} checked={prefs.theme === id} onChange={() => setPrefs({ theme: id })} />
            <span className={`v-theme-mini mini-${id}`} aria-hidden="true"><i /><i /><i /></span>
            <span className="v-theme-name"><I size={14} />{label}</span>
          </label>
        ))}
      </fieldset>
      <p className="hint">System follows your device, and changes when it does.</p>
      <Switch label="High contrast" hint="Stronger text and borders. Works with light and dark." checked={prefs.highContrast} onChange={(highContrast) => setPrefs({ highContrast })} />
    </>
  );
}

function EntriesPanel() {
  const { prefs, setPrefs } = useVault();
  return (
    <>
      <Switch label="Show the source first" hint="Open entries as plain Markdown instead of a preview. Press P on an entry to switch." checked={prefs.view === "source"} onChange={(on) => setPrefs({ view: on ? "source" : "preview" })} />
      <Switch label="Show lists instead of cards" hint="More entries fit on the screen. You can also change it beside the filters." checked={prefs.layout === "list"} onChange={(on) => setPrefs({ layout: on ? "list" : "grid" })} />
      <Switch label="Open in Claude and ChatGPT" hint="Show both in an entry’s menu. Choosing one sends the entry’s text to that website." checked={prefs.chatLinks} onChange={(chatLinks) => setPrefs({ chatLinks })} />
    </>
  );
}

function StoragePanel() {
  const { data, replaceData, toast, confirm } = useVault();
  const file = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<(FoundBackup & { name: string }) | null>(null);
  const own = useSyncExternalStore(ownStore.subscribe, ownStore.get, ownStore.server);
  const [error, setError] = useState("");
  const [space, setSpace] = useState<number | null>(null);
  const [kept, setKept] = useState<boolean | null>(null);
  const [last, setLast] = useState(() => readSmall(LAST_BACKUP_KEY));
  const [yours, setYours] = useState(0);
  const here = describe(data, own.entries.length);
  const NOT_SAVED = "Your browser didn’t save it. Storage may be full or blocked.";
  const canKeep = Boolean(navigator.storage?.persist);

  useEffect(() => {
    let live = true;
    const small = JSON.stringify(data).length;
    readOwn().then((o) => JSON.stringify([o.entries, o.versions]).length + o.files.reduce((n, f) => n + f.bytes.length, 0), () => 0)
      .then((n) => { if (live) setYours(small + n); });
    return () => { live = false; };
  }, [data, own.entries]);

  useEffect(() => {
    let live = true;
    navigator.storage?.estimate?.().then((e) => { if (live) setSpace(e.usage ?? null); }).catch(() => {});
    navigator.storage?.persisted?.().then((p) => { if (live) setKept(p); }).catch(() => {});
    return () => { live = false; };
  }, []);

  async function backUp() {
    setError("");
    const now = new Date();
    try {
      const mine = await readOwn().catch(() => null);
      downloadText(`promptuary-ai-vault-backup-${localDate(now)}.json`, JSON.stringify(makeBackup(data, now, mine ?? undefined), null, 2), "application/json");
      // Say what's missing, and don't count it as a full backup
      if (!mine) return setError("Your own entries couldn’t be read, so this backup doesn’t include them. It has the rest.");
      writeSmall(LAST_BACKUP_KEY, now.toISOString());
      setLast(now.toISOString());
      toast({ message: `Backed up ${describe(data, mine.entries.length)}.` });
    } catch { setError("The backup couldn’t be made. Try again."); }
  }

  async function open(f: File) {
    setError(""); setFound(null);
    try {
      const backup = parseBackup(await f.text());
      if (!describe(backup.data, backup.own.entries.length)) throw new Error(backup.skipped ? "Nothing in this backup could be read." : "This backup is empty. There’s nothing to restore.");
      setFound({ ...backup, name: f.name });
    } catch (e) { setError((e as Error).message); }
  }

  /** Changes both stores, or neither. Null leaves the entries alone, so the rest works where the database is blocked. */
  async function both(changeData: Parameters<typeof replaceData>[0], change: Parameters<typeof changeOwn>[0] | null): Promise<boolean> {
    if (!change) {
      if (replaceData(changeData)) return true;
      replaceData(data);
      setError(NOT_SAVED);
      return false;
    }
    try {
      const before = await readOwn();
      await changeOwn(change);
      if (replaceData(changeData)) return true;
      replaceData(data);
      await changeOwn(() => before);
    } catch { /* said below */ }
    setError(NOT_SAVED);
    return false;
  }

  async function restore(how: "add" | "replace") {
    if (!found) return;
    setError("");
    const before = data;
    const touches = how === "replace" || found.own.entries.length > 0;
    const ownBefore = touches ? await readOwn().catch(() => null) : null;
    if (touches && !ownBefore) return setError(NOT_SAVED);
    if (!(await both((now) => (how === "add" ? mergeData(now, found.data) : found.data), touches ? (now) => (how === "add" ? mergeOwn(now, found.own) : found.own) : null))) return;
    setFound(null);
    const what = describe(found.data, found.own.entries.length);
    toast({ message: how === "add" ? `Added ${what}.` : `Restored ${what}.`, action: { label: "Undo", run: () => void both(before, ownBefore && (() => ownBefore)) } });
  }

  async function keep() {
    const yes = await navigator.storage.persist().catch(() => false);
    setKept(yes);
    toast({ message: yes ? "Protected. The browser won’t clear your data by itself." : "The browser said no for now. Browsers often agree once you install AI Vault or use it more. Until then, keep a backup." });
  }

  async function deleteAll() {
    if (!(await confirm({
      title: "Delete everything?", danger: true, confirmLabel: "Delete everything",
      body: `This removes ${here || "your recently viewed list"} from this browser. You can undo it for a few seconds afterwards. After that, only a backup brings them back.`,
    }))) return;
    const before = data;
    const ownBefore = await readOwn().catch(() => null);
    if (!ownBefore) return setError(NOT_SAVED);
    if (!(await both(migrate(EMPTY_DATA), emptyOwn))) return;
    // Undo adds back what was deleted, so anything saved in the meantime stays
    toast({ message: "Everything is deleted.", action: { label: "Undo", run: () => void both((now) => mergeData(before, now), (now) => mergeOwn(ownBefore, now)) } });
  }

  return (
    <>
      {own.status === "failed" && <p className="v-found">Your own entries can’t be opened right now. {own.error}</p>}
      {own.unreadable.length > 0 && (
        <Row label="Entries that can’t be read" hint={`${own.unreadable.length} of your own entries couldn’t be read. Nothing was deleted, and a backup doesn’t include them.`}>
          <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={() => downloadText("ai-vault-unreadable-entries.json", JSON.stringify(own.unreadable, (_, v) => (v instanceof Uint8Array ? toBase64(v) : v), 2), "application/json")}><Download size={14} />Download them</button>
        </Row>
      )}
      <FolderSettings />
      <Row label="Space used" hint={`${here ? `${here}: ${size(yours)}.` : "Nothing saved yet."}${space && space > 100_000 ? ` The offline copy of the vault takes ${size(space)}.` : ""}`} />
      <Row label="Keep my data" hint={kept ? "Protected. The browser won’t clear it by itself." : canKeep ? "Browsers may clear site data when the disk is nearly full. Ask this one not to." : "This browser can’t promise to keep site data, so keep a backup."}>
        {kept ? <span className="v-done"><CheckCircle size={14} />Protected</span> : canKeep && <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={keep}><Shield size={14} />Keep my data</button>}
      </Row>
      <Row label="Back up" hint={last ? `Last backup: ${day(last)}.` : "Saves your own entries, favourites, notes and filled-in blanks to one file on your device."}>
        <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={backUp} disabled={!here}><Download size={14} />Back up</button>
      </Row>
      <Row label="Restore" hint="Opens a backup and shows what’s inside before anything changes.">
        <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={() => file.current?.click()}><Upload size={14} />Restore…</button>
        <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void open(f); }} />
      </Row>
      <div role="status">
        {error && <p className="v-found">{error}</p>}
        {found && (
          <div className="v-found">
            <p><b>{describe(found.data, found.own.entries.length)}</b>{found.at && ` from ${day(found.at)}`}, in “{found.name}”.</p>
            {found.skipped > 0 && <p className="d">{found.skipped === 1 ? "1 part of this file couldn’t be read and will be left out." : `${found.skipped} parts of this file couldn’t be read and will be left out.`}</p>}
            {here && <p className="d">Adding deletes nothing, and keeps the newer of two copies. Replacing swaps what’s here for the backup.</p>}
            <div className="v-found-actions">
              <button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={() => setFound(null)}>Cancel</button>
              {here && <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={() => void restore("replace")}>Replace everything</button>}
              <button type="button" className="v-btn v-btn-primary v-btn-sm" onClick={() => void restore("add")}>{here ? "Add to what’s here" : "Restore"}</button>
            </div>
          </div>
        )}
      </div>
      <Row label="Delete everything" hint="Removes your own entries, favourites, notes, filled-in blanks and history from this browser. Settings stay.">
        <button type="button" className="v-btn v-btn-danger v-btn-sm" onClick={deleteAll} disabled={!here && !data.recent.length}><Trash size={14} />Delete everything…</button>
      </Row>
    </>
  );
}

function AppPanel() {
  const state = useInstall();
  return (
    <>
      <p className="hint">Installed, AI Vault opens in its own window and from your dock or home screen. It works offline either way.</p>
      <div className="v-install">
        {/* eslint-disable-next-line @next/next/no-img-element -- a static icon in a static export */}
        <img src="/icon-192.png" alt="" width={42} height={42} />
        <div><b>AI Vault</b><p>Version {APP_VERSION}</p></div>
        {state === "installed" && <span className="v-done"><CheckCircle size={14} />Installed</span>}
        {state === "available" && <button type="button" className="v-btn v-btn-primary v-btn-sm" onClick={install}>Install</button>}
      </div>
      {state === "unavailable" && <p className="hint">This browser doesn’t offer installing from here. In Chrome or Edge, use the install icon in the address bar. In Safari, choose File → Add to Dock on a Mac, or Share → Add to Home Screen on iPhone and iPad.</p>}
    </>
  );
}

function VersionsPanel() {
  return RELEASES.map((r) => (
    <div className="v-release" key={r.version}>
      <h4>{r.version} <span>{day(r.date)}</span></h4>
      <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
    </div>
  ));
}

function AboutPanel() {
  const { total, index } = useVault();
  return (
    <div className="v-about">
      {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG in a static export */}
      <img src="/favicon.svg" alt="" width={48} height={48} />
      <h4>Promptuary AI Vault <span className="v-version">Version {APP_VERSION}</span></h4>
      <p>{total} prompts, skills, commands, workflows and evals for Claude Code, Codex and any LLM. Search, fill in the blanks and copy. There is no account.</p>
      <p className="d">{index.sections.map((s) => `${s.categories.reduce((n, c) => n + c.items.length, 0)} ${s.name.toLowerCase()}`).join(" · ")}</p>
      <p className="v-private"><Lock size={14} /> <span>Runs on your device. Favourites and notes are never uploaded.</span></p>
      <div className="v-about-links">
        <a className="v-btn v-btn-secondary v-btn-sm" href={HUB_URL} target="_blank" rel="noopener noreferrer">More Promptuary apps <ExternalLink size={12} /></a>
        <a className="v-btn v-btn-secondary v-btn-sm" href={REPO_URL} target="_blank" rel="noopener noreferrer"><Github size={14} /> Source on GitHub</a>
      </div>
    </div>
  );
}

const PANELS: Record<SettingsTab, () => ReactNode> = { appearance: AppearancePanel, entries: EntriesPanel, storage: StoragePanel, app: AppPanel, versions: VersionsPanel, about: AboutPanel };

export function SettingsDialog() {
  const { ui } = useVault();
  const tab = ui.settings ?? "appearance";
  const id = useId();
  const Panel = PANELS[tab];
  return (
    <Dialog open={ui.settings !== null} onClose={() => ui.setSettings(null)} title="Settings" note="Saved in this browser." className="v-settings" center>
      <div className="v-settings-grid">
        <nav className="v-settings-nav" aria-label="Settings sections">
          {TABS.map((t) => (
            <button key={t.id} type="button" aria-current={tab === t.id ? "true" : undefined} onClick={() => ui.setSettings(t.id)}><t.icon size={16} /> {t.label}</button>
          ))}
        </nav>
        <div key={tab} className="v-settings-pane" role="region" aria-labelledby={id} tabIndex={0}>
          <h3 id={id}>{TABS.find((t) => t.id === tab)?.label}</h3>
          <Panel />
        </div>
      </div>
    </Dialog>
  );
}
