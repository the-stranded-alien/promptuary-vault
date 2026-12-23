"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useState, useSyncExternalStore } from "react";
import {
  Check, ChevronLeft, ChevronRight, Code, Columns, Copy, Download, ExternalLink, Eye, Link as LinkIcon, Lock, More, Notes,
  Sliders, SourceCode, Terminal, Toolkit, Trash, NamedIcon,
} from "@/icons";
import { SITE_URL, chatUrl, copyText, downloadText, readingTime, toSkillMd, toSlashCommand } from "@/lib/formats";
import type { ReferenceData } from "@/lib/types";
import { extractVars, fillVars, fillVarsForPreview, varLabel } from "@/lib/vars";
import { FavouriteButton } from "./ItemCard";
import { MarkdownPreview, ReferenceView, SourceView } from "./Renderers";
import { Kbd, Menu, isTyping, type MenuEntry } from "./ui";
import { useVault } from "./VaultProvider";

const WIDE = "(min-width: 1100px)"; // two panes need the room
function watchWide(cb: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const VIEWS = [
  { id: "preview", label: "Preview", icon: Eye },
  { id: "source", label: "Source", icon: SourceCode },
  { id: "split", label: "Split", icon: Columns },
] as const;

interface Props { itemKey: string; markdown: string; reference: ReferenceData | null }

function VariablesPanel({ vars, values, onChange, onClear }: { vars: string[]; values: Record<string, string>; onChange: (name: string, v: string) => void; onClear: () => void }) {
  const id = useId();
  const filled = vars.filter((v) => values[v]?.trim()).length;
  return (
    <section className="v-panel" aria-labelledby={`${id}-h`}>
      <div className="v-panel-head">
        <Sliders size={16} />
        <h2 id={`${id}-h`}>Fill in the blanks</h2>
        <span className="end">
          {filled}/{vars.length}
          {filled > 0 && <button type="button" className="v-btn v-btn-ghost v-btn-sm" style={{ height: 26, padding: "0 8px" }} onClick={onClear}>Clear</button>}
        </span>
      </div>
      <div className="v-panel-body">
        <div className="v-progress" role="progressbar" aria-label="Blanks filled" aria-valuemin={0} aria-valuemax={vars.length} aria-valuenow={filled}>
          <span style={{ width: `${(filled / vars.length) * 100}%` }} />
        </div>
        {vars.map((name) => (
          <div className="v-field" key={name}>
            <label htmlFor={`${id}-${name}`}>{varLabel(name)} <code>{`{{${name}}}`}</code></label>
            <input id={`${id}-${name}`} className="v-input" value={values[name] ?? ""} placeholder={varLabel(name)} autoComplete="off" spellCheck={false}
              onChange={(e) => onChange(name, e.target.value)} />
          </div>
        ))}
        <p className="v-note-status" style={{ margin: 0 }}><Lock size={12} /> Saved on this device for next time.</p>
      </div>
    </section>
  );
}

function NotesPanel({ itemKey, title }: { itemKey: string; title: string }) {
  const { data, setNote, toast } = useVault();
  const id = useId();
  const note = data.notes[itemKey];
  const text = note?.text ?? "";
  const [failed, setFailed] = useState(false);

  function remove() {
    const before = note;
    if (!setNote(itemKey, "")) return setFailed(true);
    toast({ message: `Note on “${title}” deleted.`, action: before ? { label: "Undo", run: () => setNote(itemKey, before.text) } : undefined });
  }

  return (
    <section className="v-panel" aria-labelledby={`${id}-h`}>
      <div className="v-panel-head">
        <Notes size={16} />
        <h2 id={`${id}-h`}>Your notes</h2>
        {text && (
          <span className="end">
            <button type="button" className="pr-icon-btn" data-danger="" aria-label="Delete note" data-tooltip="Delete note" data-tooltip-align="end" onClick={remove}>
              <Trash size={14} />
            </button>
          </span>
        )}
      </div>
      <div className="v-panel-body">
        <label htmlFor={`${id}-t`} className="sr-only">Your notes on {title}</label>
        <textarea id={`${id}-t`} className="v-textarea" value={text} placeholder="How you use this, what to change next time…"
          onChange={(e) => setFailed(!setNote(itemKey, e.target.value))} />
        <p className="v-note-status" style={{ margin: 0 }} aria-live="polite">
          {failed ? "Your browser didn't save this. Copy it somewhere safe." : <><Lock size={12} /> {note?.updated ? `Saved on this device · ${new Date(note.updated).toLocaleDateString()}` : "Private to this browser."}</>}
        </p>
      </div>
    </section>
  );
}

export function ItemView({ itemKey, markdown, reference }: Props) {
  const { byKey, data, prefs, setPrefs, setVars, markViewed, toast, toggleFavourite } = useVault();
  const router = useRouter();
  const loc = byKey.get(itemKey)!;
  const { item, section, category } = loc;
  const [copied, setCopied] = useState(false);
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => false);
  const view = reference || (prefs.view === "split" && !wide) ? "preview" : prefs.view;
  const views = VIEWS.filter((v) => v.id !== "split" || wide);

  const vars = useMemo(() => (reference ? [] : extractVars(markdown)), [markdown, reference]);
  const values = useMemo(() => data.vars[itemKey] ?? {}, [data.vars, itemKey]);
  const filled = useMemo(() => fillVars(markdown, values), [markdown, values]);
  const preview = useMemo(() => fillVarsForPreview(markdown, values), [markdown, values]);
  const blanksLeft = vars.filter((v) => !values[v]?.trim()).length;

  const idx = category.items.findIndex((i) => i.key === itemKey);
  const prev = idx > 0 ? category.items[idx - 1] : null;
  const next = idx < category.items.length - 1 ? category.items[idx + 1] : null;

  useEffect(() => { markViewed(itemKey); }, [itemKey, markViewed]);

  async function copy() {
    if (await copyText(filled)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      toast({ message: blanksLeft ? `Copied. ${blanksLeft} ${blanksLeft === 1 ? "blank is" : "blanks are"} still to fill.` : "Copied to the clipboard." });
    } else {
      toast({ tone: "error", message: "Your browser blocked the clipboard. Select the text in Source view and copy it instead." });
    }
  }

  async function copyAs(text: string, what: string) {
    toast(await copyText(text)
      ? { message: `Copied as ${what}.` }
      : { tone: "error", message: "Your browser blocked the clipboard." });
  }

  function openIn(app: "claude" | "chatgpt") {
    const { url, truncated } = chatUrl(app, filled);
    window.open(url, "_blank", "noopener,noreferrer");
    if (truncated) toast({ message: "This entry is long, so only the start was sent. Use Copy to paste all of it." });
  }

  // Single-key shortcuts while reading an entry.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector('[aria-modal="true"], [role="menu"]')) return;
      const k = e.key.toLowerCase();
      if (k === "c") { e.preventDefault(); void copy(); }
      else if (k === "f") { e.preventDefault(); toggleFavourite(itemKey); }
      else if (k === "p" && !reference) { e.preventDefault(); setPrefs({ view: view === "preview" ? "source" : "preview" }); }
      else if (e.key === "[" && prev) { e.preventDefault(); router.push(`/${prev.key}/`); }
      else if (e.key === "]" && next) { e.preventDefault(); router.push(`/${next.key}/`); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const filename = `${item.id}.md`;
  const menu: MenuEntry[] = [
    { label: "Copy link", icon: LinkIcon, onSelect: () => copyAs(`${SITE_URL}/${itemKey}/`, "a link") },
    { label: "Download as Markdown", icon: Download, hint: ".md", onSelect: () => downloadText(filename, filled) },
    ...(item.kind === "markdown" ? [
      { divider: true } as const,
      { heading: "Copy for Claude Code" } as const,
      { label: "Copy as SKILL.md", icon: Toolkit, onSelect: () => copyAs(toSkillMd(item, filled), "SKILL.md") },
      { label: "Copy as slash command", icon: Terminal, onSelect: () => copyAs(toSlashCommand(item, filled), "a slash command") },
      ...(prefs.chatLinks ? [
      { divider: true } as const,
      { heading: "Open in a chat (sends the text)" } as const,
      { label: "Open in Claude", icon: ExternalLink, onSelect: () => openIn("claude") },
      { label: "Open in ChatGPT", icon: ExternalLink, onSelect: () => openIn("chatgpt") },
      ] : []),
    ] : []),
  ];

  const kindLabel = reference ? "Reference" : section.id === "skills" ? "Skill" : section.name.replace(/s$/, "");
  const clearVars = () => {
    const before = values;
    setVars(itemKey, {});
    toast({ message: "Blanks cleared.", action: { label: "Undo", run: () => setVars(itemKey, before) } });
  };
  const varsPanel = vars.length > 0 && (
    <VariablesPanel vars={vars} values={values} onClear={clearVars} onChange={(name, v) => setVars(itemKey, { ...values, [name]: v })} />
  );

  return (
    <div className="v-page v-page-item">
      <div className="v-itembar">
        <nav className="v-crumbs" aria-label="Breadcrumb">
          <Link href={`/${section.id}/`}>{section.name}</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/${section.id}/${category.id}/`}>{category.name}</Link>
        </nav>
        <div className="v-actions">
          {!reference && (
            <div className="v-tabs" role="tablist" aria-label="View">
              {views.map((v, i) => (
                <button key={v.id} type="button" role="tab" id={`tab-${v.id}`} aria-selected={view === v.id} aria-controls="doc-panel" className="v-tab" tabIndex={view === v.id ? 0 : -1}
                  onClick={() => setPrefs({ view: v.id })}
                  onKeyDown={(e) => {
                    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
                    if (!step) return;
                    e.preventDefault();
                    const to = views[(i + step + views.length) % views.length].id;
                    setPrefs({ view: to });
                    document.getElementById(`tab-${to}`)?.focus();
                  }}>
                  <v.icon size={14} /> <span className="label">{v.label}</span>
                </button>
              ))}
            </div>
          )}
          <FavouriteButton itemKey={itemKey} title={item.title} className="pr-icon-btn v-star" size={18} />
          <Menu label="More ways to use this" items={menu}>
            <More size={18} />
          </Menu>
          <button type="button" className={`v-btn v-btn-primary${copied ? " v-copied" : ""}`} onClick={copy} aria-keyshortcuts="C">
            {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : Object.keys(values).length ? "Copy filled-in" : "Copy"}
          </button>
        </div>
      </div>
      <div className="v-item" data-split={view === "split" || undefined}>
        <article aria-labelledby="item-title" style={{ minWidth: 0 }}>
          <h1 className="v-item-title" id="item-title">{item.title}</h1>
          <p className="v-item-desc">{item.description}</p>
          <div className="v-item-meta">
            <span className="v-badge"><NamedIcon name={category.icon} size={12} /> {kindLabel}</span>
            {vars.length > 0 && <><span className="dot" aria-hidden="true" /><span>{vars.length} {vars.length === 1 ? "blank" : "blanks"} to fill</span></>}
            <span className="dot" aria-hidden="true" />
            <span>{readingTime(item.words)}</span>
            {item.tags.length > 0 && <span className="dot" aria-hidden="true" />}
            {item.tags.map((t) => <Link key={t} className="v-tag" href={`/${section.id}/?tag=${encodeURIComponent(t)}`}>#{t}</Link>)}
          </div>

          {varsPanel && <div className="v-narrow-only" style={{ marginBottom: 16 }}>{varsPanel}</div>}

          <div className="v-doc" id="doc-panel" role={reference ? undefined : "tabpanel"} aria-labelledby={reference ? undefined : `tab-${view}`}>
            <div className="v-doc-bar">
              <Code size={14} /> <span>{section.id}/{item.file}</span>
              {vars.length > 0 && <span className="end">{vars.length - blanksLeft} of {vars.length} blanks filled</span>}
            </div>
            <div className="v-panes">
              {view !== "preview" && <SourceView text={filled} />}
              {view !== "source" && (
                <div className="v-doc-body" tabIndex={view === "split" ? 0 : undefined}>
                  {reference ? <ReferenceView data={reference} /> : <MarkdownPreview markdown={preview} />}
                </div>
              )}
            </div>
          </div>

          <nav className="v-pager" aria-label="More in this category">
            {prev && (
              <Link href={`/${prev.key}/`} rel="prev">
                <span className="dir"><ChevronLeft size={12} /> Previous <Kbd>[</Kbd></span>
                <span className="t">{prev.title}</span>
              </Link>
            )}
            {next && (
              <Link href={`/${next.key}/`} rel="next" className="next">
                <span className="dir">Next <Kbd>]</Kbd> <ChevronRight size={12} /></span>
                <span className="t">{next.title}</span>
              </Link>
            )}
          </nav>
        </article>

        <aside className="v-rail" aria-label="Tools for this entry">
          {varsPanel && <div className="v-wide-only">{varsPanel}</div>}
          <NotesPanel itemKey={itemKey} title={item.title} />
          <section className="v-panel" aria-labelledby="related-h">
            <div className="v-panel-head">
              <NamedIcon name={category.icon} size={16} />
              <h2 id="related-h">More in {category.name}</h2>
            </div>
            <ul className="v-related">
              {category.items.map((i) => (
                <li key={i.key}>
                  <Link href={`/${i.key}/`} aria-current={i.key === itemKey ? "page" : undefined}>
                    <span className="t">{i.title}</span>
                    <span className="d">{i.description}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
