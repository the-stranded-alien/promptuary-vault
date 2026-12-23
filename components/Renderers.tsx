"use client";

import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, CheckCircle, Copy, ExternalLink, Info, Warning, XCircle } from "@/icons";
import { copyText } from "@/lib/formats";
import type { ReferenceData, RefSection } from "@/lib/types";
import { Kbd } from "./ui";

/* ── Copy button used inside documents ─────────────────────────────── */

export function CopyButton({ text, getText, label = "Copy", className = "pr-icon-btn" }: { text?: string; getText?: () => string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={className} aria-label={done ? "Copied" : label} data-tooltip={done ? "Copied" : label} data-tooltip-align="end"
      onClick={async () => {
        if (await copyText(text ?? getText?.() ?? "")) {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }
      }}>
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

function CodeBlock({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLPreElement>(null);
  return (
    <pre ref={ref}>
      {children}
      <CopyButton label="Copy code" className="pr-icon-btn v-codeblock-copy" getText={() => ref.current?.querySelector("code")?.textContent ?? ""} />
    </pre>
  );
}

const VAR_CODE = /^\{\{[A-Z][A-Z0-9_]*\}\}$/;

const mdComponents: Components = {
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ children, className }) => {
    const text = typeof children === "string" ? children : "";
    if (!className && VAR_CODE.test(text)) return <code className="v-var" aria-label={`Blank to fill: ${text.slice(2, -2)}`}>{children}</code>;
    return <code className={className}>{children}</code>;
  },
  table: ({ children }) => <div className="v-table-wrap" tabIndex={0} role="region" aria-label="Table"><table>{children}</table></div>,
  a: ({ href, children }) => {
    const external = href?.startsWith("http");
    return <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{children}</a>;
  },
};

/** Smallest heading level used in the document (outside code fences). */
function minHeading(markdown: string): number {
  let fenced = false;
  let min = 7;
  for (const line of markdown.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    const m = !fenced && /^(#{1,6})\s/.exec(line);
    if (m) min = Math.min(min, m[1].length);
  }
  return min;
}

type Level = 1 | 2 | 3 | 4 | 5 | 6;
const H = { 2: "h2", 3: "h3", 4: "h4", 5: "h5", 6: "h6" } as const;

/** The page's h1 is the entry title, so the document's top heading level becomes h2 and the rest follow. */
function headingComponents(shift: number): Components {
  const make = (level: Level) => {
    const out = Math.min(6, Math.max(2, level + shift)) as 2 | 3 | 4 | 5 | 6;
    const Tag = H[out];
    const look = `v-doc-h${Math.min(4, Math.max(1, out - 1))}`;
    function Heading({ children }: { children?: ReactNode }) { return <Tag className={look}>{children}</Tag>; }
    return Heading;
  };
  return { h1: make(1), h2: make(2), h3: make(3), h4: make(4), h5: make(5), h6: make(6) };
}

export function MarkdownPreview({ markdown }: { markdown: string }) {
  const min = minHeading(markdown);
  const components = useMemo(() => ({ ...mdComponents, ...headingComponents(min === 7 ? 1 : 2 - min) }), [min]);
  return (
    <div className="v-prose">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>{markdown}</ReactMarkdown>
    </div>
  );
}

/* ── Source view: line numbers and light syntax tint ───────────────── */

function tintLine(line: string): ReactNode {
  const parts = line.split(/(\{\{[A-Z][A-Z0-9_]*\}\})/g);
  return parts.map((p, i) => (/^\{\{[A-Z][A-Z0-9_]*\}\}$/.test(p) ? <span key={i} className="var">{p}</span> : p));
}

function lineClasses(lines: string[]): string[] {
  let fenced = false;
  return lines.map((line) => {
    const fence = /^\s*```/.test(line);
    if (fence) fenced = !fenced;
    return fence || fenced ? "f" : /^#{1,6}\s/.test(line) ? "h" : /^>\s?/.test(line) ? "q" : "";
  });
}

export function SourceView({ text }: { text: string }) {
  const lines = text.replace(/\n$/, "").split("\n");
  const classes = lineClasses(lines);
  return (
    <pre className="v-source" tabIndex={0} aria-label="Source">
      {lines.map((line, i) => {
        const cls = classes[i];
        return (
          <span key={i} className="ln">
            <span className={`tx ${cls}`}>{line ? tintLine(line) : " "}</span>
            {"\n"}
          </span>
        );
      })}
    </pre>
  );
}

/* ── Reference pages ───────────────────────────────────────────────── */

/** "23 December 2026". Built by hand so the server and the browser always agree. */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function longDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

const TIP_ICON = { info: Info, warning: Warning, good: CheckCircle, bad: XCircle };
const TIP_LABEL = { info: "Tip", warning: "Caution", good: "Do", bad: "Don't" };

function RefHead({ title, description, id }: { title?: string; description?: string; id: string }) {
  if (!title) return null;
  return (
    <div className="v-ref-head">
      <h2 id={id}>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
}

function RefBlock({ sec, id }: { sec: RefSection; id: string }) {
  switch (sec.variant) {
    case "commands":
      return (
        <div className="v-ref-list" role="list">
          {sec.items.map((c, i) => (
            <div key={i} className="v-ref-row" role="listitem">
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <code className="cmd">{c.cmd}</code>
                {c.badge && <span className="v-badge neutral">{c.badge}</span>}
              </div>
              <div>
                <div className="desc">{c.desc}</div>
                {c.example && <div className="ex">e.g. {c.example}</div>}
              </div>
              <CopyButton text={c.cmd} label={`Copy ${c.cmd}`} />
            </div>
          ))}
        </div>
      );
    case "shortcuts":
      return (
        <div className="v-ref-list" role="list">
          {sec.items.map((s, i) => (
            <div key={i} className="v-ref-row" role="listitem" style={{ gridTemplateColumns: "minmax(140px, 30%) minmax(0, 1fr)" }}>
              <div className="keys">
                {s.keys.map((k, ki) => <span key={ki} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>{ki > 0 && "+"}<Kbd>{k}</Kbd></span>)}
              </div>
              <div className="desc">{s.action}{s.note && <span className="v-muted"> ({s.note})</span>}</div>
            </div>
          ))}
        </div>
      );
    case "code":
      return (
        <>
          <div className="v-ref-code">
            <div className="bar"><span>{sec.language}</span><CopyButton text={sec.code} label="Copy code" /></div>
            <pre tabIndex={0} aria-labelledby={id}><code>{sec.code}</code></pre>
          </div>
          {sec.note && <p className="v-ref-note">{sec.note}</p>}
        </>
      );
    case "table":
      return (
        <div className="v-ref-table" tabIndex={0} role="group" aria-labelledby={id}>
          <table>
            <thead><tr>{sec.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
            <tbody>
              {sec.rows.map((row, ri) => (
                <tr key={ri}>{row.map((cell, ci) => <td key={ci}>{ci === 0 ? (sec.plain ? <strong>{cell}</strong> : <code>{cell}</code>) : cell}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "steps":
      return (
        <ol className="v-steps">
          {sec.items.map((s, i) => (
            <li key={i}><div><div className="t">{s.title}</div><div className="b">{s.body}</div></div></li>
          ))}
        </ol>
      );
    case "tips":
      return (
        <div className="v-tips">
          {sec.items.map((t, i) => {
            const type = t.type ?? "info";
            const TIcon = TIP_ICON[type];
            return (
              <div key={i} className="v-tip" data-type={type}>
                <TIcon size={16} variant="outline" aria-label={TIP_LABEL[type]} />
                <div><div className="t">{t.title}</div><div className="b">{t.body}</div></div>
              </div>
            );
          })}
        </div>
      );
    case "cards":
      return (
        <div className="v-ref-cards">
          {sec.items.map((c, i) => (
            <div key={i} className="v-ref-card">
              {c.badge && <span className="v-badge" style={{ marginBottom: 8 }}>{c.badge}</span>}
              <div className="t">{c.title}</div>
              {c.subtitle && <div className="s">{c.subtitle}</div>}
              <p className="b">{c.body}</p>
            </div>
          ))}
        </div>
      );
    case "text":
      return <p style={{ margin: 0, color: "var(--text-2)", fontSize: 15 }}>{sec.content}</p>;
  }
}

export function ReferenceView({ data, related }: { data: ReferenceData; related?: ReactNode }) {
  return (
    <div className="v-ref">
      {data.intro && <p className="v-ref-intro">{data.intro}</p>}
      {data.sections.map((sec, i) => (
        <section key={i} aria-labelledby={sec.title ? `ref-${i}` : undefined}>
          <RefHead title={sec.title} description={"description" in sec ? sec.description : undefined} id={`ref-${i}`} />
          <RefBlock sec={sec} id={`ref-${i}`} />
        </section>
      ))}
      {related}
      {data.sources && data.sources.length > 0 && (
        <footer className="v-ref-sources">
          <h2>Sources</h2>
          <ul>{data.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title} <ExternalLink size={12} /></a></li>)}</ul>
          {data.checked && <p>Checked on <time dateTime={data.checked}>{longDate(data.checked)}</time>. These tools change often: if something here doesn’t work, trust the source.</p>}
        </footer>
      )}
    </div>
  );
}
