"use client";

import { useEffect, useState } from "react";
import { Undo } from "@/icons";
import { changesOnly, diffLines } from "@/lib/diff";
import type { OwnEntry, OwnVersion } from "@/lib/own";
import { readVersions, saveEntry } from "@/lib/ownDb";
import { Dialog } from "./ui";
import { useVault } from "./VaultProvider";

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function HistoryDialog({ entry, open, onClose }: { entry: OwnEntry; open: boolean; onClose: () => void }) {
  const { toast } = useVault();
  const [list, setList] = useState<OwnVersion[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    let live = true;
    readVersions(entry.id).then((v) => { if (live) { setList(v); setFailed(false); } }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [open, entry.id, entry.updated]);
  const version = list?.find((v) => v.id === picked) ?? list?.[0];
  const text = (v: OwnVersion["entry"]) => `${v.title}\n${v.description}\n${v.tags.join(", ")}\n\n${v.body}`;
  const changes = version ? changesOnly(diffLines(text(version.entry), text(entry))) : [];

  async function restore() {
    if (!version) return;
    const r = await saveEntry({ ...entry, ...version.entry }, entry.updated, "Before an older version was restored").catch(() => null);
    if (!r?.ok) return toast({ tone: "error", message: r ? "This entry changed in another tab a moment ago. Look again, then restore." : "Your browser didn’t save it. Nothing changed." });
    onClose();
    toast({ message: "Restored. What was there is in the version history.", action: { label: "Undo", run: () => { void saveEntry({ ...r.entry, title: entry.title, description: entry.description, body: entry.body, tags: entry.tags }, r.entry.updated); } } });
  }

  return (
    <Dialog open={open} onClose={onClose} title="Version history" note={`“${entry.title}”. The last 30 versions are kept.`} className="v-history" center>
      {failed ? <p className="v-panel-empty">The versions couldn’t be read. Close this and try again.</p>
        : !version ? <p className="v-panel-empty">{list ? "No older versions yet. One is kept each time you come back and change something." : "Loading…"}</p>
        : (
          <div className="v-history-grid">
            <ul className="v-related" aria-label="Versions">
              {list!.map((v) => (
                <li key={v.id}>
                  <button type="button" aria-current={v.id === version.id ? "true" : undefined} onClick={() => setPicked(v.id)}>
                    <span className="t"><time dateTime={v.at}>{when(v.at)}</time></span>
                    <span className="d">{v.reason}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="v-history-main">
              <div className="v-history-bar">
                <span>From this version to now</span>
                <button type="button" className="v-btn v-btn-primary v-btn-sm" onClick={() => void restore()}><Undo size={14} /> Restore this version</button>
              </div>
              <pre className="v-diff" tabIndex={0} role="region" aria-label="Changes since this version">
                {changes.length ? changes.map((l, i) => (l
                  ? <span key={i} className={l.type}><span className="sr-only">{l.type === "add" ? "Added: " : l.type === "del" ? "Removed: " : ""}</span><span aria-hidden="true">{l.type === "add" ? "+ " : l.type === "del" ? "− " : "  "}</span>{l.text}{"\n"}</span>
                  : <span key={i} className="gap">⋯{"\n"}</span>)) : "The text is the same as now."}
              </pre>
            </div>
          </div>
        )}
    </Dialog>
  );
}
