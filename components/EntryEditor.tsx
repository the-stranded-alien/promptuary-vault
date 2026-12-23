"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Check, Eye, Pencil, Sliders, Warning } from "@/icons";
import { KINDS, hrefOf } from "@/lib/mine";
import { ownKey, type OwnEntry, type OwnKind } from "@/lib/own";
import { createSaver } from "@/lib/saver";
import { extractVars, fillVarsForPreview } from "@/lib/vars";
import { MarkdownPreview } from "./Renderers";
import { useVault } from "./VaultProvider";

interface Fields { title: string; kind: OwnKind; description: string; body: string; tags: string; collections: string; extra: string }
const fieldsOf = (e: OwnEntry): Fields => ({ title: e.title, kind: e.kind, description: e.description, body: e.body, tags: e.tags.join(", "), collections: e.collections.join(", "), extra: e.extra });
const list = (s: string) => [...new Set(s.split(",").map((t) => t.trim().replace(/^#/, "")).filter(Boolean))];

const STATUS = { idle: "Saves as you type", saving: "Saving…", saved: "Saved on this device", failed: "Couldn’t save", conflict: "Not saved yet" };

/** `stored` is what the database holds, or undefined for an entry that isn't saved yet. */
export function EntryEditor({ initial, stored }: { initial: OwnEntry; stored: OwnEntry | undefined }) {
  const { mine, own, toast } = useVault();
  const router = useRouter();
  const id = useId();
  const [f, setF] = useState(() => fieldsOf(initial));
  const [tab, setTab] = useState<"write" | "preview">("write");
  const [saver] = useState(() => createSaver(initial.id, stored?.updated ?? null));
  const state = useSyncExternalStore(saver.subscribe, saver.get, saver.get);
  const body = useRef<HTMLTextAreaElement>(null);
  const title = useRef<HTMLInputElement>(null);
  const vars = useMemo(() => extractVars(f.body), [f.body]);
  const preview = useMemo(() => fillVarsForPreview(f.body, {}), [f.body]);
  const known = useMemo(() => [...new Set(own.entries.flatMap((e) => e.collections))], [own.entries]);

  const change = (patch: Partial<Fields>) => {
    const next = { ...f, ...patch };
    setF(next);
    // Nothing is created before there is something to keep
    if (!stored && state.status === "idle" && !next.title.trim() && !next.body.trim() && !next.description.trim()) return;
    saver.change({ ...initial, ...next, title: next.title.trim() || "Untitled", tags: list(next.tags), collections: list(next.collections) });
  };

  useEffect(() => { if (!initial.title) title.current?.focus(); }, [initial.title]);
  useEffect(() => {
    const leave = () => saver.leave();
    const hidden = () => { if (document.hidden) leave(); };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => { window.removeEventListener("pagehide", leave); document.removeEventListener("visibilitychange", hidden); leave(); };
  }, [saver]);
  // Another tab saved while nothing here was waiting: show its text
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the database, which is outside React
    if (stored && saver.adopt(stored)) setF(fieldsOf(stored));
  }, [stored, saver]);

  async function done() {
    if (await saver.flush()) router.push(stored || state.status !== "idle" ? hrefOf(ownKey(initial.id)) : "/mine/");
    else if (saver.get().status === "failed") toast({ tone: "error", message: "Your browser didn’t save this. Copy your text somewhere safe before you leave." });
  }

  async function answer(how: "mine" | "other" | "both") {
    const other = saver.get().other;
    try {
      await saver.resolve(how);
    } catch { return toast({ tone: "error", message: "Your browser didn’t save it. Your text is still here." }); }
    if (how === "mine") return;
    if (other) setF(fieldsOf(other));
    else router.push("/mine/");
    if (how === "both") toast({ message: "Both are kept. Yours is saved as a copy." });
  }

  /** Puts {{NAME}} at the cursor, or around what's selected. The browser's own typing keeps ⌘Z working. */
  function insertBlank() {
    const el = body.current;
    if (!el) return;
    el.focus();
    const chosen = el.value.slice(el.selectionStart, el.selectionEnd).toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^[^A-Z]+|_+$/g, "");
    const name = chosen || "NAME";
    const at = el.selectionStart;
    if (!document.execCommand("insertText", false, `{{${name}}}`)) change({ body: `${el.value.slice(0, at)}{{${name}}}${el.value.slice(el.selectionEnd)}` });
    if (!chosen) el.setSelectionRange(at + 2, at + 2 + name.length);
  }

  const isFile = f.kind === "skill" || f.kind === "command";
  return (
    <div className="v-page v-page-item v-editor">
      <div className="v-itembar">
        <nav className="v-crumbs" aria-label="Breadcrumb"><Link href="/mine/">{mine.name}</Link><span aria-hidden="true">/</span><span aria-current="page">{stored ? "Edit" : "New"}</span></nav>
        <span className="v-save-state" role="status" data-bad={state.status === "failed" || state.status === "conflict" || undefined}>{STATUS[state.status]}</span>
        <div className="v-actions">
          <div className="v-tabs v-editor-tabs" role="group" aria-label="Show">
            <button type="button" className="v-tab" aria-pressed={tab === "write"} onClick={() => setTab("write")}><Pencil size={14} /> Write</button>
            <button type="button" className="v-tab" aria-pressed={tab === "preview"} onClick={() => setTab("preview")}><Eye size={14} /> Preview</button>
          </div>
          <button type="button" className="v-btn v-btn-primary" onClick={() => void done()}><Check size={16} /> Done</button>
        </div>
      </div>
      <h1 className="sr-only">{stored ? `Edit ${f.title || "Untitled"}` : "New entry"}</h1>

      {state.status === "conflict" && (
        <div className="v-found v-conflict" role="alert">
          <p><Warning size={16} /> <b>{state.other ? "This entry was changed in another tab." : "This entry was deleted in another tab."}</b> Your text here isn’t saved yet.</p>
          <div className="v-found-actions">
            {state.other && <button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={() => void answer("both")}>Keep both</button>}
            <button type="button" className="v-btn v-btn-secondary v-btn-sm" onClick={() => void answer("other")}>{state.other ? "Use the other" : "Let it go"}</button>
            <button type="button" className="v-btn v-btn-primary v-btn-sm" onClick={() => void answer("mine")}>Keep mine</button>
          </div>
        </div>
      )}

      <div className="v-editor-head">
        <div className="v-field v-span"><label htmlFor={`${id}-t`}>Title</label>
          <input ref={title} id={`${id}-t`} className="v-input" value={f.title} placeholder="What it does" autoComplete="off" onChange={(e) => change({ title: e.target.value })} /></div>
        <div className="v-field"><label htmlFor={`${id}-k`}>Type</label>
          <select id={`${id}-k`} className="v-input" value={f.kind} onChange={(e) => change({ kind: e.target.value as OwnKind })}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></div>
        <div className="v-field v-span"><label htmlFor={`${id}-d`}>{f.kind === "skill" ? "When to use it" : "Description"}</label>
          <input id={`${id}-d`} className="v-input" value={f.description} placeholder={f.kind === "skill" ? "The assistant reads this to decide when the skill fits" : "One line that helps you find it"} autoComplete="off" onChange={(e) => change({ description: e.target.value })} /></div>
        <div className="v-field"><label htmlFor={`${id}-g`}>Tags</label>
          <input id={`${id}-g`} className="v-input" value={f.tags} placeholder="review, python" autoComplete="off" onChange={(e) => change({ tags: e.target.value })} /></div>
        <div className="v-field"><label htmlFor={`${id}-c`}>Collections</label>
          <input id={`${id}-c`} className="v-input" value={f.collections} placeholder="Work, Client A" autoComplete="off" list={`${id}-known`} onChange={(e) => change({ collections: e.target.value })} />
          <datalist id={`${id}-known`}>{known.map((c) => <option key={c} value={c} />)}</datalist></div>
      </div>
      {isFile && (
        <details className="v-extra" open={initial.extra !== "" || undefined}>
          <summary>More settings for this {f.kind}</summary>
          <div className="v-field"><label htmlFor={`${id}-x`}>Front matter, one setting on each line</label>
            <textarea id={`${id}-x`} className="v-textarea" value={f.extra} rows={3} spellCheck={false} placeholder={f.kind === "skill" ? "allowed-tools: Read, Grep" : "argument-hint: \"[branch]\""} onChange={(e) => change({ extra: e.target.value })} /></div>
        </details>
      )}

      <div className="v-editor-panes" data-tab={tab}>
        <section className="v-doc v-editor-write" aria-label="Write">
          <div className="v-doc-bar">
            <label htmlFor={`${id}-b`}>Text, in Markdown</label>
            <span className="end"><button type="button" className="v-btn v-btn-ghost v-btn-sm" onClick={insertBlank}><Sliders size={14} /> Add a blank</button></span>
          </div>
          <textarea ref={body} id={`${id}-b`} className="v-editor-text" value={f.body} spellCheck placeholder={"You are a careful reviewer. Look at this {{LANGUAGE}} code and…"} onChange={(e) => change({ body: e.target.value })} />
          <div className="v-editor-foot">{vars.length ? <>{vars.length === 1 ? "1 blank" : `${vars.length} blanks`}: {vars.map((v) => <code key={v}>{v}</code>)}</> : <>Write {"{{NAME}}"} in capitals wherever something changes each time.</>}</div>
        </section>
        <section className="v-doc v-editor-preview" aria-label="Preview" tabIndex={0}>
          <div className="v-doc-bar"><Eye size={14} /> Preview</div>
          <div className="v-doc-body">{f.body.trim() ? <MarkdownPreview markdown={preview} /> : <p className="v-muted">What you write appears here.</p>}</div>
        </section>
      </div>
    </div>
  );
}
