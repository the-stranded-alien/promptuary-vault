"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Book, Check, Copy, Download, Eye, Write, NamedIcon } from "@/icons";
import { LAYOUTS, blankLabels, bundleFiles, bundleHref, bundleKey, copyAll, leftFor, missingFrom, spread, type LayoutId } from "@/lib/bundles";
import { addFound, type Found } from "@/lib/files";
import { copyText, downloadBlob } from "@/lib/formats";
import { MINE, hrefOf, kindOf, kindOfSection } from "@/lib/mine";
import { ownKey } from "@/lib/own";
import { changeOwn } from "@/lib/ownDb";
import { fillVars, fillVarsForPreview } from "@/lib/vars";
import { makeZip } from "@/lib/zip";
import { BlanksPanel } from "./BlanksPanel";
import { MarkdownPreview } from "./Renderers";
import { Menu } from "./ui";
import { useVault } from "./VaultProvider";

export function BundleView({ id, texts }: { id: string; /** The text of each step. */ texts: string[] }) {
  const { index, byKey, own, data, setVars, replaceData, toast } = useVault();
  const bundle = index.bundles.find((b) => b.id === id)!;
  const steps = useMemo(() => bundle.steps.map((s, i) => ({ item: byKey.get(s.key)!.item, when: s.when, text: texts[i] })), [bundle, byKey, texts]);
  const key = bundleKey(id);
  const answers = useMemo(() => data.vars[key] ?? {}, [data.vars, key]);
  const values = useMemo(() => spread(bundle.blanks, answers), [bundle, answers]);
  const [open, setOpen] = useState<string[]>([]);
  const [copied, setCopied] = useState("");
  const [busy, setBusy] = useState(false);
  const missing = missingFrom(bundle, steps, own);

  async function copy(what: string, text: string, message: string) {
    if (!(await copyText(text))) return toast({ tone: "error", message: "Your browser blocked the clipboard. Open a step, select its text and copy it instead." });
    setCopied(what);
    setTimeout(() => setCopied(""), 1600);
    toast({ message });
  }

  async function add() {
    setBusy(true);
    let ids: string[] = [], added: Found[] = [];
    try {
      // Checked again inside, so two tabs or a double click can't add them twice
      await changeOwn((now) => { added = missingFrom(bundle, steps, now); const r = addFound(now, added.map((found) => ({ found }))); ids = r.ids; return r.own; });
    } catch {
      setBusy(false);
      return toast({ tone: "error", message: "Your browser didn’t save them. Storage may be full or blocked." });
    }
    setBusy(false);
    if (!ids.length) return;
    const keys = ids.map(ownKey);
    // Each copy gets the answers that it has a blank for
    replaceData((d) => {
      const vars = { ...d.vars };
      added.forEach((m, i) => {
        const mine = Object.fromEntries(Object.entries(values).filter(([v]) => m.body.includes(`{{${v}}}`)));
        if (Object.keys(mine).length) vars[keys[i]] = mine;
      });
      return { ...d, vars };
    });
    toast({ message: `${ids.length} ${ids.length === 1 ? "entry" : "entries"} added to Yours, in “${bundle.title}”.`, action: { label: "Undo", run: () => {
      const gone = new Set(ids);
      changeOwn((now) => ({ entries: now.entries.filter((e) => !gone.has(e.id)), files: now.files.filter((f) => !gone.has(f.entryId)), versions: now.versions.filter((v) => !gone.has(v.entryId)) })).then(
        () => { replaceData((d) => ({ ...d, vars: Object.fromEntries(Object.entries(d.vars).filter(([k]) => !keys.includes(k))) })); },
        () => toast({ tone: "error", message: "That couldn’t be undone. You can delete them in Yours." }));
    } } });
  }

  async function download(tool: LayoutId) {
    try {
      downloadBlob(`${bundle.id}${tool === "files" ? "" : `-${tool}`}.zip`, await makeZip(bundleFiles(bundle, steps, values, tool)));
      toast({ message: tool === "files" ? "Downloaded as Markdown files." : `Downloaded for ${LAYOUTS.find((l) => l.id === tool)!.name}. Start with how-to-use-${bundle.id}.md.` });
    } catch {
      toast({ tone: "error", message: "The download couldn’t be made. Try again." });
    }
  }

  const clear = () => {
    const before = answers;
    setVars(key, {});
    toast({ message: "Blanks cleared.", action: { label: "Undo", run: () => setVars(key, before) } });
  };
  const blanks = bundle.blanks.length > 0 && (
    <BlanksPanel fields={bundle.blanks} values={answers} note="Type it once. It goes into every step that needs it." onClear={clear} onChange={(name, v) => setVars(key, { ...answers, [name]: v })} />
  );
  const guides = bundle.guides.map((g) => byKey.get(g)!);
  const others = index.bundles.filter((b) => b.id !== id);

  return (
    <div className="v-page v-page-item">
      <div className="v-itembar">
        <nav className="v-crumbs" aria-label="Breadcrumb"><Link href="/bundles/">Bundles</Link></nav>
        <div className="v-actions">
          <Menu label="Download for your tool" buttonClassName="v-btn v-btn-secondary v-btn-compact" showTooltip={false} items={[{ heading: "Download for your tool" }, ...LAYOUTS.map((l) => ({ label: l.name, hint: l.dir.replace(/\/$/, "") || ".md", onSelect: () => void download(l.id) }))]}>
            <Download size={16} /> <span className="label">Download</span>
          </Menu>
          {missing.length
            ? <button type="button" className="v-btn v-btn-secondary" disabled={busy} onClick={() => void add()}><Write size={16} /> Add to Yours</button>
            : <Link className="v-btn v-btn-secondary" href={`/${MINE}/?in=${encodeURIComponent(bundle.title)}`}><Check size={16} /> See in Yours</Link>}
          <button type="button" className={`v-btn v-btn-primary${copied === "all" ? " v-copied" : ""}`} onClick={() => void copy("all", copyAll(bundle, steps, values), `All ${steps.length} steps copied. Paste them into a chat.`)}>
            {copied === "all" ? <Check size={16} /> : <Copy size={16} />} {copied === "all" ? "Copied" : "Copy all"}
          </button>
        </div>
      </div>
      <div className="v-item">
        <article aria-labelledby="bundle-title" style={{ minWidth: 0 }}>
          <h1 className="v-item-title" id="bundle-title">{bundle.title}</h1>
          <p className="v-item-desc">{bundle.description}</p>
          <div className="v-item-meta">
            <span className="v-badge"><NamedIcon name={bundle.icon} size={12} /> Bundle</span>
            <span className="dot" aria-hidden="true" /><span>{steps.length} steps</span>
            {bundle.blanks.length > 0 && <><span className="dot" aria-hidden="true" /><span>{bundle.blanks.length} {bundle.blanks.length === 1 ? "blank" : "blanks"} to fill once</span></>}
          </div>
          {blanks && <div className="v-narrow-only" style={{ marginBottom: 16 }}>{blanks}</div>}

          <h2 className="sr-only">Steps</h2>
          <ol className="v-bundle-steps">
            {steps.map((s) => {
              const shown = open.includes(s.item.key), left = leftFor(bundle.blanks, s.item.vars);
              return (
                <li key={s.item.key}>
                  <div className="v-bundle-step">
                    <div className="body">
                      <h3><Link href={hrefOf(s.item.key)}>{s.item.title}</Link> <span className="v-tag">{kindOf(kindOfSection(s.item.sectionId)).name}</span></h3>
                      <p>{s.when}</p>
                      {left.length > 0 && <p className="later">Fill in when you use it: {blankLabels(left)}</p>}
                    </div>
                    <button type="button" className="pr-icon-btn" aria-expanded={shown} aria-label={`${shown ? "Hide" : "Show"} the text of ${s.item.title}`} data-tooltip={shown ? "Hide the text" : "Show the text"} data-tooltip-align="end"
                      onClick={() => setOpen(shown ? open.filter((k) => k !== s.item.key) : [...open, s.item.key])}><Eye size={16} /></button>
                    <button type="button" className="pr-icon-btn" aria-label={`Copy ${s.item.title}`} data-tooltip="Copy this step" data-tooltip-align="end"
                      onClick={() => void copy(s.item.key, fillVars(s.text, values), `“${s.item.title}” copied.`)}>{copied === s.item.key ? <Check size={16} /> : <Copy size={16} />}</button>
                  </div>
                  {shown && <div className="v-doc"><div className="v-doc-body"><MarkdownPreview markdown={fillVarsForPreview(s.text, values)} /></div></div>}
                </li>
              );
            })}
          </ol>
        </article>

        <aside className="v-rail" aria-label="About this bundle">
          {blanks && <div className="v-wide-only">{blanks}</div>}
          {guides.length > 0 && (
            <section className="v-panel" aria-labelledby="guides-h">
              <div className="v-panel-head"><Book size={16} /><h2 id="guides-h">Good to read first</h2></div>
              <ul className="v-related">
                {guides.map((g) => <li key={g.item.key}><Link href={hrefOf(g.item.key)}><span className="t">{g.item.title}</span><span className="d">{g.item.description}</span></Link></li>)}
              </ul>
            </section>
          )}
          <section className="v-panel" aria-labelledby="more-h">
            <div className="v-panel-head"><NamedIcon name="toolkit" size={16} /><h2 id="more-h">Other bundles</h2></div>
            <ul className="v-related">
              {others.map((b) => <li key={b.id}><Link href={bundleHref(b.id)}><span className="t">{b.title}</span></Link></li>)}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
