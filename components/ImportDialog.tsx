"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { File as FileIcon, Folder, Upload, Warning } from "@/icons";
import { fromDrop, fromInput, readChosen } from "@/lib/dropped";
import { addFound, findEntries, isReadme, isScript, matchOf, textOf, type Found, type Match, type RawFile } from "@/lib/files";
import { KINDS, hrefOf, kindOf } from "@/lib/mine";
import { emptyOwn, mergeOwn, ownKey, type OwnData, type OwnKind } from "@/lib/own";
import { changeOwn, readOwn } from "@/lib/ownDb";
import { Dialog } from "./ui";
import { useVault } from "./VaultProvider";

interface Row { found: Found; match: Match; on: boolean; replace: boolean }
const count = (n: number) => (n === 1 ? "1 entry" : `${n} entries`);
const plain = (bytes: Uint8Array) => { const t = textOf(bytes); return t === null ? "This file isn’t text." : t.length > 20_000 ? `${t.slice(0, 20_000)}\n… (the rest is not shown)` : t; };

export function ImportDialog() {
  const { ui } = useVault();
  return ui.importing ? <Import given={ui.importing} /> : null;
}

function Import({ given }: { given: Promise<RawFile[]> | true }) {
  const { ui, toast } = useVault();
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [own, setOwn] = useState<OwnData>(emptyOwn);
  const [left, setLeft] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(given !== true);
  const files = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const close = () => ui.setImporting(null);

  async function look(from: Promise<RawFile[]>) {
    setBusy(true); setError("");
    try {
      const got = findEntries(await from);
      const own = await readOwn();
      if (!got.found.length) throw new Error(got.left.some((p) => p.endsWith(".json")) ? "There are no Markdown files here. If this is a backup, restore it in Settings, under Storage." : "There’s nothing here to import. AI Vault reads Markdown and text files, skill folders and ZIP files.");
      const seen = new Set<string>();
      setRows(got.found.map((found) => {
        const match = matchOf(found, own);
        const key = JSON.stringify([found.kind, found.title, found.description, found.body, found.extra, found.files.map((f) => f.path)]);
        const twice = seen.has(key);
        seen.add(key);
        return { found, match, on: match.state !== "same" && !twice && (got.found.length === 1 || !isReadme(found.source)), replace: false };
      }));
      setOwn(own);
      setLeft(got.left);
    } catch (e) { setRows(null); setError((e as Error).message); }
    setBusy(false);
  }
  const started = useRef(false);
  useEffect(() => {
    if (started.current || given === true) return;
    started.current = true;
    void look(given);
  });
  useEffect(() => { folder.current?.setAttribute("webkitdirectory", ""); }, [rows]); // React has no such attribute

  const set = (i: number, patch: Partial<Row>) => setRows((all) => all && all.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const chosen = rows?.filter((r) => r.on) ?? [];

  async function add() {
    const picks = chosen.map((r) => ({ found: r.found, ...(r.replace && r.match.state !== "new" ? { replaces: r.match.entry.id } : {}) }));
    let ids: string[] = [];
    let before: OwnData | null = null;
    setBusy(true);
    try {
      await changeOwn((now) => { before = now; const r = addFound(now, picks); ids = r.ids; return r.own; });
    } catch { setBusy(false); return setError("Your browser didn’t save them. Storage may be full or blocked. Nothing was added."); }
    close();
    const touched = new Set(ids);
    toast({ message: `Added ${count(ids.length)}.`, action: { label: "Undo", run: () => {
      changeOwn((now) => {
        const rest = { entries: now.entries.filter((e) => !touched.has(e.id)), files: now.files.filter((f) => !touched.has(f.entryId)), versions: now.versions.filter((v) => !touched.has(v.entryId)) };
        return mergeOwn(rest, { entries: before!.entries.filter((e) => touched.has(e.id)), files: before!.files.filter((f) => touched.has(f.entryId)), versions: before!.versions.filter((v) => touched.has(v.entryId)) });
      }).catch(() => toast({ tone: "error", message: "Your browser didn’t undo it. The entries are still here." }));
    } } });
    router.push(ids.length === 1 ? hrefOf(ownKey(ids[0])) : "/mine/");
  }

  return (
    <Dialog open onClose={close} title="Import" note={rows ? "Nothing is saved until you choose Add." : "Markdown files, skill folders and ZIP files. They stay on this device."} className="v-import" center>
      {!rows ? (
        <div className="v-dialog-body">
          {busy ? <p className="v-muted" role="status">Reading…</p> : (
            <>
              <div className="v-import-pick">
                <button type="button" className="v-btn v-btn-secondary" onClick={() => files.current?.click()}><FileIcon size={16} /> Choose files</button>
                <button type="button" className="v-btn v-btn-secondary v-wide" onClick={() => folder.current?.click()}><Folder size={16} /> Choose a folder</button>
                <span className="v-muted v-wide">or drop them anywhere in AI Vault</span>
                <input ref={files} type="file" multiple hidden aria-label="Files to import" accept=".md,.markdown,.mdx,.txt,.zip,.skill" onChange={(e) => { if (e.target.files?.length) void look(readChosen(fromInput(e.target.files))); }} />
                <input ref={folder} type="file" multiple hidden aria-label="Folder to import" onChange={(e) => { if (e.target.files?.length) void look(readChosen(fromInput(e.target.files))); }} />
              </div>
              <div className="v-field">
                <label htmlFor={`${id}-p`}>Or paste the text</label>
                <textarea id={`${id}-p`} className="v-textarea" rows={8} value={text} spellCheck={false} placeholder="A prompt, a SKILL.md or a slash command" onChange={(e) => setText(e.target.value)} />
              </div>
            </>
          )}
          <div role="alert">{error && <p className="v-import-error"><Warning size={16} /> {error}</p>}</div>
        </div>
      ) : (
        <>
          <ul className="v-import-list" tabIndex={0} aria-label="What was found">
            {rows.map(({ found: f, match, on, replace }, i) => {
              const scripts = f.files.filter((x) => isScript(x.path)).length;
              return (
                <li key={i} data-off={!on || undefined}>
                  <input type="checkbox" id={`${id}-${i}`} checked={on} onChange={(e) => set(i, { on: e.target.checked })} />
                  <div className="main">
                    <label htmlFor={`${id}-${i}`}>{f.title}</label>
                    {f.description && <p className="d">{f.description}</p>}
                    {match.state === "same" && <p className="note">You already have this one.</p>}
                    {match.state === "different" && (
                      <p className="note">You have a different “{match.entry.title}”.{" "}
                        <select aria-label={`What to do with ${f.title}`} value={replace ? "replace" : "both"} onChange={(e) => set(i, { replace: e.target.value === "replace" })}>
                          <option value="both">Keep both</option>
                          <option value="replace">Replace mine</option>
                        </select>
                      </p>
                    )}
                    {scripts > 0 && <p className="note warn"><Warning size={14} /> Comes with {scripts === 1 ? "a script" : `${scripts} scripts`}. AI Vault never runs {scripts === 1 ? "it" : "them"}, but your AI tool can. Read {scripts === 1 ? "it" : "them"} first.</p>}
                    <details>
                      <summary>Look inside{f.files.length > 0 && ` (${f.files.length + 1} files)`}</summary>
                      <pre tabIndex={0} role="region" aria-label={`Text of ${f.title}`}>{plain(new TextEncoder().encode([f.extra, f.body].filter(Boolean).join("\n\n")))}</pre>
                      {f.files.map((x) => <details key={x.path}><summary><code>{x.path}</code></summary><pre tabIndex={0} role="region" aria-label={x.path}>{plain(x.bytes)}</pre></details>)}
                    </details>
                  </div>
                  <select className="kind" aria-label={`Type of ${f.title}`} value={f.kind} onChange={(e) => { const found = { ...f, kind: e.target.value as OwnKind }; set(i, { found, match: matchOf(found, own) }); }}>
                    {KINDS.filter((k) => !f.files.length || k.id === "skill").map((k) => <option key={k.id} value={k.id}>{kindOf(k.id).name}</option>)}
                  </select>
                </li>
              );
            })}
          </ul>
          {left.length > 0 && <details className="v-import-left"><summary>{left.length === 1 ? "1 file is left out" : `${left.length} files are left out`}: not Markdown or text, or empty</summary><p>{left.slice(0, 50).join(", ")}{left.length > 50 && "…"}</p></details>}
          <div role="alert">{error && <p className="v-import-error"><Warning size={16} /> {error}</p>}</div>
        </>
      )}
      <div className="v-dialog-foot">
        <button type="button" className="v-btn v-btn-ghost" onClick={rows ? () => { setRows(null); setError(""); } : close}>{rows ? "Back" : "Cancel"}</button>
        {rows
          ? <button type="button" className="v-btn v-btn-primary" disabled={!chosen.length || busy} onClick={() => void add()}><Upload size={16} /> Add {count(chosen.length)}</button>
          : <button type="button" className="v-btn v-btn-primary" disabled={!text.trim() || busy} onClick={() => void look(Promise.resolve([{ path: ".md", bytes: new TextEncoder().encode(text) }]))}>Continue</button>}
      </div>
    </Dialog>
  );
}

/** Files dropped anywhere open Import. */
export function DropToImport() {
  const { ui } = useVault();
  const [over, setOver] = useState(false);
  const { setImporting } = ui;
  useEffect(() => {
    const has = (e: DragEvent) => Boolean(e.dataTransfer?.types.includes("Files"));
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onOver = (e: DragEvent) => {
      if (!has(e)) return;
      e.preventDefault();
      setOver(true);
      clearTimeout(timer);
      timer = setTimeout(() => setOver(false), 200); // dragover keeps firing while it's here
    };
    const onDrop = (e: DragEvent) => {
      if (!has(e) || !e.dataTransfer) return;
      e.preventDefault();
      setOver(false);
      const read = fromDrop(e.dataTransfer).then(readChosen);
      read.catch(() => {}); // the dialog says it
      setImporting(read);
    };
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => { clearTimeout(timer); window.removeEventListener("dragover", onOver); window.removeEventListener("drop", onDrop); };
  }, [setImporting]);
  return over ? <div className="v-drop" aria-hidden="true"><p><Upload size={20} /> Drop to import</p></div> : null;
}
