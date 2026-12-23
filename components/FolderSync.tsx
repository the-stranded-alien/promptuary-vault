"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { FolderSync as FolderIcon, Refresh, Warning } from "@/icons";
import { allow, choose, connect, disconnect, folderStore, startFolder, syncNow } from "@/lib/folderStore";
import { mergeOwn } from "@/lib/own";
import { changeOwn } from "@/lib/ownDb";
import type { Answer, Question } from "@/lib/sync";
import { useVault } from "./VaultProvider";

export const useFolder = () => useSyncExternalStore(folderStore.subscribe, folderStore.get, folderStore.server);
const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const count = (n: number) => (n === 1 ? "1 entry" : `${n} entries`);

/** Runs the sync, and says when it needs a click. */
export function FolderWatcher() {
  const { toast, toasts, dismissToast, ui } = useVault();
  const { setSettings } = ui;
  const { status, name, questions } = useFolder();
  useEffect(() => startFolder(), []);
  useEffect(() => {
    if (status === "ask") toast({ key: "folder", sticky: true, message: `Your browser wants a click before it opens the folder “${name}” again.`, action: { label: "Allow", run: () => void allow() } });
  }, [status, name, toast]);
  const n = questions.length;
  useEffect(() => {
    if (n && !document.querySelector(".v-settings .v-decide")) toast({ key: "folder", sticky: true, message: n === 1 ? "One entry in your folder needs a decision." : `${n} entries in your folder need a decision.`, action: { label: "Decide", run: () => setSettings("storage") } });
  }, [n, toast, setSettings]);
  // Settled, here or in another tab: the notice has nothing left to say
  const old = toasts.find((t) => t.key === "folder");
  useEffect(() => { if (old && !n && status !== "ask") dismissToast(old.id); }, [old, n, status, dismissToast]);
  return null;
}

/** One line in the sidebar, only when a folder is connected. */
export function FolderLine() {
  const { ui } = useVault();
  const f = useFolder();
  if (f.status === "loading" || f.status === "off" || f.status === "unsupported") return null;
  const bad = f.status === "failed" || f.status === "ask" || f.questions.length > 0;
  return (
    <button type="button" className="v-folder-line" data-bad={bad || undefined} onClick={() => ui.setSettings("storage")}>
      {bad ? <Warning size={14} /> : <FolderIcon size={14} />}
      <span>{f.status === "failed" ? "Folder not synced" : f.status === "ask" ? "Folder waits for you" : f.questions.length ? `${f.questions.length} to decide` : f.status === "syncing" && !f.at ? "Syncing…" : `Synced to ${f.name}`}</span>
    </button>
  );
}

const ABOUT: Record<Question["about"], { text: string; answers: { id: Answer; label: string }[] }> = {
  both: { text: "Changed here and in the folder.", answers: [{ id: "both", label: "Keep both" }, { id: "other", label: "Use the other" }, { id: "mine", label: "Keep mine" }] },
  "gone-folder": { text: "Its file is gone from the folder.", answers: [{ id: "delete", label: "Delete it here too" }, { id: "keep", label: "Put the file back" }] },
  "gone-here": { text: "Deleted here. Its file is still in the folder.", answers: [{ id: "delete", label: "Delete the file" }, { id: "keep", label: "Bring it back" }] },
};

export function FolderSettings() {
  const { toast, confirm } = useVault();
  const f = useFolder();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const on = !["loading", "off", "unsupported"].includes(f.status);

  async function pick() {
    setError("");
    try {
      const got = await choose();
      if (!got) return;
      const parts = [got.here ? `${count(got.here)} of yours will be written there.` : "", got.there ? `${count(got.there)} found there will be added here.` : "", !got.here && !got.there ? "It’s empty, and so is Yours. What you write next will appear there." : ""];
      if (!(await confirm({ title: `Sync with “${got.handle.name}”?`, confirmLabel: "Start syncing", body: `${parts.filter(Boolean).join(" ")} AI Vault only uses vault.json and the folders prompts, skills, commands, workflows and evals inside it. It asks before it deletes anything.` }))) return;
      setBusy(true);
      await connect(got.handle);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  async function decide(ids: string[], how: Answer) {
    setBusy(true);
    const deleted = await syncNow(new Map(ids.map((id) => [id, how])));
    setBusy(false);
    if (deleted.length) toast({ message: `Deleted ${count(deleted.length)}.`, action: { label: "Undo", run: () => void changeOwn((now) => deleted.reduce((all, d) => mergeOwn(all, d), now)).catch(() => toast({ tone: "error", message: "Your browser didn’t undo it." })) } });
  }

  if (f.status === "unsupported") return <div className="v-setting"><div><div className="t">Sync to a folder</div><div className="d">This works in Chrome and Edge on a computer. In this browser, export your entries from Yours, or make a backup.</div></div></div>;
  const groups = (["both", "gone-folder", "gone-here"] as const).map((about) => ({ about, list: f.questions.filter((q) => q.about === about) })).filter((g) => g.list.length);
  return (
    <>
      <div className="v-setting">
        <div>
          <div className="t">Sync to a folder</div>
          <div className="d" role="status">
            {!on ? "Keeps your entries as Markdown files on your computer, both ways. Your editor and AI tools can use them." : f.status === "ask" ? `Your browser wants a click before it opens “${f.name}” again.` : f.status === "failed" ? `“${f.name}”: ${f.error}` : f.questions.length ? `“${f.name}”: ${f.questions.length === 1 ? "one entry needs" : `${f.questions.length} entries need`} a decision. The rest is in step.` : f.at ? `“${f.name}” is in step with AI Vault. Last checked at ${time(f.at)}.` : `Syncing with “${f.name}”…`}
          </div>
        </div>
        {!on ? <button type="button" className="v-btn v-btn-secondary v-btn-sm" disabled={busy || f.status === "loading"} onClick={() => void pick()}><FolderIcon size={14} />Choose a folder…</button>
          : f.status === "ask" ? <button type="button" className="v-btn v-btn-primary v-btn-sm" onClick={() => void allow()}>Allow</button>
          : <button type="button" className="v-btn v-btn-secondary v-btn-sm" disabled={busy || f.status === "syncing"} onClick={() => void syncNow()}><Refresh size={14} />Sync now</button>}
      </div>
      {error && <p className="v-found" role="alert">{error}</p>}
      {f.unread.length > 0 && <p className="v-found">Left alone, because {f.unread.length === 1 ? "it is empty or isn’t text" : "they are empty or aren’t text"}: {f.unread.join(", ")}</p>}
      {groups.map(({ about, list }) => (
        <div className="v-found v-decide" key={about}>
          <p><b>{ABOUT[about].text}</b></p>
          <ul>
            {list.map((q) => (
              <li key={q.id}>
                <span className="t">{q.title}<code>{q.path}</code></span>
                <span className="v-decide-actions">{ABOUT[about].answers.map((a, i, all) => <button key={a.id} type="button" className={`v-btn v-btn-sm ${i === all.length - 1 ? "v-btn-primary" : "v-btn-secondary"}`} aria-label={`${a.label}: ${q.title}`} disabled={busy} onClick={() => void decide([q.id], a.id)}>{a.label}</button>)}</span>
              </li>
            ))}
          </ul>
          {list.length > 1 && <div className="v-found-actions">{ABOUT[about].answers.map((a) => <button key={a.id} type="button" className="v-btn v-btn-ghost v-btn-sm" disabled={busy} onClick={() => void decide(list.map((q) => q.id), a.id)}>All {list.length}: {a.label.toLowerCase()}</button>)}</div>}
        </div>
      ))}
      {on && <p className="v-folder-off">
        <button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={() => void pick()}>Use another folder…</button>
        <button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={() => void disconnect().then(() => toast({ message: "Syncing stopped. The files stay in the folder, and your entries stay here." }))}>Stop syncing</button>
      </p>}
    </>
  );
}
