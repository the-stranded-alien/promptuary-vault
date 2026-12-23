"use client";

import { useEffect, useRef, useState } from "react";
import { Download, File as FileIcon, Plus, Trash, Warning } from "@/icons";
import { isScript, textOf } from "@/lib/files";
import { downloadBlob } from "@/lib/formats";
import { cleanPath, type OwnEntry, type OwnFile } from "@/lib/own";
import { readFiles, saveFiles } from "@/lib/ownDb";
import { Dialog } from "./ui";
import { useVault } from "./VaultProvider";

const size = (n: number) => (n < 1000 ? `${n} B` : n < 1_000_000 ? `${Math.round(n / 1000)} KB` : `${(n / 1_000_000).toFixed(1)} MB`);

/** The files beside a skill's SKILL.md. */
export function FilesPanel({ entry }: { entry: OwnEntry }) {
  const { toast } = useVault();
  const [files, setFiles] = useState<OwnFile[]>([]);
  const [shown, setShown] = useState<OwnFile | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let live = true;
    readFiles(entry.id).then((f) => { if (live) setFiles(f); }, () => {});
    return () => { live = false; };
  }, [entry.id, entry.updated]);
  if (entry.kind !== "skill" && !files.length) return null;
  const failed = () => toast({ tone: "error", message: "Your browser didn’t save that. Storage may be full or blocked." });

  async function add(list: File[]) {
    try {
      const all = new Map((await readFiles(entry.id)).map((f) => [f.path, { path: f.path, bytes: f.bytes as Uint8Array }]));
      let added = 0;
      for (const f of list) {
        // SKILL.md is the text above
        if (!cleanPath(f.name) || f.name.toLowerCase() === "skill.md" || f.size > 10_000_000) continue;
        all.set(f.name, { path: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
        added++;
      }
      if (added) await saveFiles(entry.id, [...all.values()]);
      if (added < list.length) toast({ tone: "error", message: "Some files were left out. A file can be up to 10 MB, and SKILL.md is the text of this entry." });
    } catch { failed(); }
  }
  async function remove(file: OwnFile) {
    try {
      await saveFiles(entry.id, (await readFiles(entry.id)).filter((f) => f.path !== file.path));
      setShown(null);
      toast({ message: `“${file.path}” removed.`, action: { label: "Undo", run: () => { readFiles(entry.id).then((now) => saveFiles(entry.id, [...now.filter((f) => f.path !== file.path), file])).catch(failed); } } });
    } catch { failed(); }
  }

  return (
    <section className="v-panel" aria-labelledby="files-h">
      <div className="v-panel-head">
        <FileIcon size={16} /><h2 id="files-h">Files</h2>
        <span className="end"><button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={() => input.current?.click()}><Plus size={14} /> Add</button></span>
        <input ref={input} type="file" multiple hidden aria-label="Files to add to this skill" onChange={(e) => { const list = [...(e.target.files ?? [])]; e.target.value = ""; void add(list); }} />
      </div>
      {files.length ? (
        <ul className="v-related">
          {files.map((f) => (
            <li key={f.path}><button type="button" onClick={() => setShown(f)}><span className="t"><code>{f.path}</code></span><span className="d">{size(f.bytes.length)}{isScript(f.path) && " · script"}</span></button></li>
          ))}
        </ul>
      ) : <p className="v-panel-empty">Scripts, templates or examples that go beside SKILL.md.</p>}
      <Dialog open={shown !== null} onClose={() => setShown(null)} title={shown?.path ?? ""} note={shown ? size(shown.bytes.length) : ""} className="v-import" center>
        {shown && (
          <>
            {isScript(shown.path) && <p className="v-import-error"><Warning size={16} /> AI Vault never runs scripts, but your AI tool can. Read this before you use the skill.</p>}
            <pre className="v-file" tabIndex={0} role="region" aria-label={`Text of ${shown.path}`}>{textOf(shown.bytes) ?? "This file isn’t text, so it can’t be shown."}</pre>
            <div className="v-dialog-foot">
              <button type="button" className="v-btn v-btn-ghost" onClick={() => void remove(shown)}><Trash size={16} /> Remove</button>
              <button type="button" className="v-btn v-btn-secondary" onClick={() => downloadBlob(shown.path.split("/").at(-1)!, new Blob([shown.bytes]))}><Download size={16} /> Download</button>
            </div>
          </>
        )}
      </Dialog>
    </section>
  );
}
