"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Contrast, Download, ExternalLink, Github, History, Info, Lock, Monitor, Moon, Sun, Trash, Upload, type Icon } from "@/icons";
import { downloadText } from "@/lib/formats";
import { APP_VERSION, RELEASES } from "@/lib/releases";
import { EMPTY_DATA, makeBackup, mergeData, parseBackup, type ThemeChoice } from "@/lib/store";
import { HUB_URL, REPO_URL } from "./AppShell";
import { Dialog } from "./ui";
import { useVault, type SettingsTab } from "./VaultProvider";

const TABS: { id: SettingsTab; label: string; icon: Icon }[] = [
  { id: "appearance", label: "Appearance", icon: Contrast },
  { id: "storage", label: "Storage", icon: Lock },
  { id: "about", label: "About", icon: Info },
  { id: "versions", label: "Versions", icon: History },
];

export function Switch({ checked, onChange, labelledBy, describedBy }: { checked: boolean; onChange: (v: boolean) => void; labelledBy: string; describedBy?: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-labelledby={labelledBy} aria-describedby={describedBy} className="v-switch" onClick={() => onChange(!checked)} />;
}

function Appearance() {
  const { prefs, setPrefs } = useVault();
  const hcId = useId();
  const hcDesc = useId();
  const themeId = useId();
  const choices: { id: ThemeChoice; label: string; icon: Icon }[] = [
    { id: "light", label: "Light", icon: Sun },
    { id: "dark", label: "Dark", icon: Moon },
    { id: "system", label: "System", icon: Monitor },
  ];
  return (
    <>
      <h3>Appearance</h3>
      <p className="hint">Saved in this browser.</p>
      <div className="v-setting">
        <div>
          <div className="t" id={themeId}>Theme</div>
          <div className="d">System follows your device setting.</div>
        </div>
        <div className="v-segmented" role="radiogroup" aria-labelledby={themeId}
          onKeyDown={(e) => {
            if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
            e.preventDefault();
            const i = choices.findIndex((c) => c.id === prefs.theme);
            const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 1;
            const next = choices[(i + step + choices.length) % choices.length];
            setPrefs({ theme: next.id });
            (e.currentTarget.querySelector(`[data-id="${next.id}"]`) as HTMLElement | null)?.focus();
          }}>
          {choices.map((c) => (
            <button key={c.id} data-id={c.id} type="button" role="radio" aria-checked={prefs.theme === c.id} tabIndex={prefs.theme === c.id ? 0 : -1} onClick={() => setPrefs({ theme: c.id })}>
              <c.icon size={14} /> {c.label}
            </button>
          ))}
        </div>
      </div>
      <div className="v-setting">
        <div>
          <div className="t" id={hcId}>High contrast</div>
          <div className="d" id={hcDesc}>Stronger text and borders. Works with light and dark.</div>
        </div>
        <Switch checked={prefs.highContrast} onChange={(v) => setPrefs({ highContrast: v })} labelledBy={hcId} describedBy={hcDesc} />
      </div>
    </>
  );
}

function Storage() {
  const { data, replaceData, toast, confirm, byKey } = useVault();
  const fileRef = useRef<HTMLInputElement>(null);
  const [usage, setUsage] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const persistId = useId();
  const persistDesc = useId();

  useEffect(() => {
    let live = true;
    navigator.storage?.estimate?.().then((e) => {
      if (live && e.usage !== undefined) setUsage(`${(e.usage / 1024).toFixed(0)} KB used by this site`);
    }).catch(() => undefined);
    navigator.storage?.persisted?.().then((p) => { if (live) setPersisted(p); }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  const favs = data.favourites.filter((k) => byKey.has(k)).length;
  const notes = Object.keys(data.notes).length;
  const vars = Object.keys(data.vars).length;
  const hasAny = favs + notes + vars + data.recent.length > 0;

  function exportBackup() {
    const date = new Date().toISOString().slice(0, 10);
    downloadText(`ai-vault-backup-${date}.json`, JSON.stringify(makeBackup(data), null, 2), "application/json");
    toast({ message: "Backup downloaded. Keep it somewhere safe." });
  }

  async function importBackup(file: File) {
    try {
      const incoming = parseBackup(await file.text());
      const before = data;
      const merged = mergeData(before, incoming);
      if (!replaceData(merged)) throw new Error("Your browser didn't save the import. Storage may be full or blocked.");
      toast({
        message: `Imported ${incoming.favourites.length} favourites and ${Object.keys(incoming.notes).length} notes.`,
        action: { label: "Undo", run: () => replaceData(before) },
      });
    } catch (e) {
      toast({ tone: "error", message: (e as Error).message });
    }
  }

  async function clearAll() {
    const ok = await confirm({
      title: "Clear favourites and notes?",
      body: "This removes your favourites, notes, filled-in variables and history from this browser. You can undo it right after, or export a backup first.",
      confirmLabel: "Clear everything",
      danger: true,
    });
    if (!ok) return;
    const before = data;
    replaceData({ ...EMPTY_DATA, favourites: [], notes: {}, vars: {}, recent: [] });
    toast({ message: "Favourites and notes cleared.", action: { label: "Undo", run: () => replaceData(before) } });
  }

  return (
    <>
      <h3>Storage</h3>
      <p className="hint">Everything you save in AI Vault stays in this browser. Nothing is uploaded. {usage}</p>
      <div className="v-setting">
        <div>
          <div className="t">Your data</div>
          <div className="d">{favs} favourites · {notes} notes · {vars} entries with filled-in variables</div>
        </div>
      </div>
      <div className="v-setting">
        <div>
          <div className="t">Back up</div>
          <div className="d">Download a .json file you can import here or in another browser.</div>
        </div>
        <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={exportBackup} disabled={!hasAny}><Download size={14} /> Export…</button>
      </div>
      <div className="v-setting">
        <div>
          <div className="t">Restore</div>
          <div className="d">Import adds to what&apos;s here. Nothing is overwritten; the newer of two notes wins.</div>
        </div>
        <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Import…</button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-hidden="true" tabIndex={-1}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importBackup(f); }} />
      </div>
      {persisted !== null && (
        <div className="v-setting">
          <div>
            <div className="t" id={persistId}>Keep data when space runs low</div>
            <div className="d" id={persistDesc}>Asks the browser not to clear this site&apos;s storage automatically.</div>
          </div>
          <Switch checked={persisted} labelledBy={persistId} describedBy={persistDesc} onChange={async (v) => {
            if (!v) { toast({ message: "Browsers don't let a site give this up. Clear site data in your browser settings instead." }); return; }
            const granted = await navigator.storage.persist().catch(() => false);
            setPersisted(granted);
            toast({ message: granted ? "Your browser will keep AI Vault's data." : "Your browser declined. Export a backup now and then to be safe." });
          }} />
        </div>
      )}
      <div className="v-setting">
        <div>
          <div className="t">Clear everything</div>
          <div className="d">Removes favourites, notes and history from this browser.</div>
        </div>
        <button type="button" className="v-btn v-btn-danger v-btn-sm" onClick={clearAll} disabled={!hasAny}><Trash size={14} /> Clear…</button>
      </div>
    </>
  );
}

function About() {
  const { total, index } = useVault();
  return (
    <>
      <h3>About</h3>
      <p className="hint">Promptuary AI Vault {APP_VERSION}</p>
      <p style={{ margin: "0 0 12px", color: "var(--text-2)" }}>
        A library of {total} prompts, skills, commands, workflows and evals for Claude Code, Codex and any LLM. Search it, fill in the blanks and copy.
      </p>
      <p style={{ margin: "0 0 12px", color: "var(--text-2)" }}>
        <em>Promptuary</em> comes from the Latin <em>promptuarium</em>: a storehouse, a place you draw what you need from, ready to hand.
      </p>
      <p className="v-private" style={{ margin: "0 0 16px" }}><Lock size={14} /> <span>Runs on your device. There are no accounts and no tracking. Favourites, notes and variables stay in this browser.</span></p>
      <p className="v-muted" style={{ fontSize: 13, margin: "0 0 16px" }}>{index.sections.map((s) => `${s.categories.reduce((n, c) => n + c.items.length, 0)} ${s.name.toLowerCase()}`).join(" · ")}</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <a className="v-btn v-btn-secondary v-btn-sm" href={HUB_URL} target="_blank" rel="noopener noreferrer">promptuary.in <ExternalLink size={12} /></a>
        <a className="v-btn v-btn-secondary v-btn-sm" href={REPO_URL} target="_blank" rel="noopener noreferrer"><Github size={14} /> Source on GitHub</a>
        <a className="v-btn v-btn-secondary v-btn-sm" href="https://www.linkedin.com/company/promptuary/" target="_blank" rel="noopener noreferrer">LinkedIn <ExternalLink size={12} /></a>
      </div>
    </>
  );
}

function Versions() {
  return (
    <>
      <h3>Versions</h3>
      <p className="hint">What changed in each release.</p>
      {RELEASES.map((r) => (
        <div className="v-release" key={r.version}>
          <h4>{r.version} <span>{new Date(r.date + "T00:00:00").toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })}</span></h4>
          <ul>{r.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </div>
      ))}
    </>
  );
}

export function SettingsDialog() {
  const { ui } = useVault();
  const tab = ui.settings ?? "appearance";
  const baseId = useId();
  return (
    <Dialog open={ui.settings !== null} onClose={() => ui.setSettings(null)} title="Settings" className="v-settings">
      <div className="v-settings-grid">
        <div className="v-settings-nav" role="tablist" aria-orientation="vertical" aria-label="Settings sections"
          onKeyDown={(e) => {
            const keys = ["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"];
            if (!keys.includes(e.key)) return;
            e.preventDefault();
            const i = TABS.findIndex((t) => t.id === tab);
            const next = TABS[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length];
            ui.setSettings(next.id);
            document.getElementById(`${baseId}-tab-${next.id}`)?.focus();
          }}>
          {TABS.map((t) => (
            <button key={t.id} id={`${baseId}-tab-${t.id}`} type="button" role="tab" aria-selected={tab === t.id} aria-controls={`${baseId}-panel`}
              tabIndex={tab === t.id ? 0 : -1} onClick={() => ui.setSettings(t.id)}>
              <t.icon size={16} /> {t.label}
            </button>
          ))}
        </div>
        <div className="v-settings-pane" role="tabpanel" id={`${baseId}-panel`} aria-labelledby={`${baseId}-tab-${tab}`} tabIndex={0}>
          {tab === "appearance" && <Appearance />}
          {tab === "storage" && <Storage />}
          {tab === "about" && <About />}
          {tab === "versions" && <Versions />}
        </div>
      </div>
    </Dialog>
  );
}
