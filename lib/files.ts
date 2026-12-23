/**
 * The user's entries as ordinary files, and back. Import, export and the synced folder all use this:
 *   prompts/<name>.md   workflows/<name>.md   evals/<name>.md   commands/<name>.md
 *   skills/<name>/SKILL.md, with the skill's other files beside it
 *   vault.json          what the files can't say: titles, tags and collections of skills and commands
 * Pure, so it can be tested.
 */
import { toSkillMd, toSlashCommand } from "./formats";
import { slug } from "./mine";
import { OWN_KINDS, cleanPath, versionOf, type OwnData, type OwnEntry, type OwnFile, type OwnKind } from "./own";

export interface RawFile { path: string; bytes: Uint8Array }

export const MAX_FILES = 2000;
export const MAX_BYTES = 50_000_000;
export const META_FILE = "vault.json";
export const DIRS: Record<OwnKind, string> = { prompt: "prompts", skill: "skills", command: "commands", workflow: "workflows", eval: "evals" };

/* ── Reading front matter ────────────────────────────────────────────── */

const unquote = (s: string): string | null => {
  const double = /^("(?:[^"\\]|\\.)*")\s*(?:#.*)?$/.exec(s);
  if (double) { try { return JSON.parse(double[1]) as string; } catch { return null; } }
  const single = /^'((?:[^']|'')*)'\s*(?:#.*)?$/.exec(s);
  return single ? single[1].replace(/''/g, "'") : null;
};

/** One value on one line of text. Null when it is something this doesn't understand. */
function scalar(first: string, rest: string[]): string | null {
  const head = first.trim();
  const more = rest.map((l) => l.trim()).filter(Boolean);
  if (/^[|>][+-]?\d?[+-]?$/.test(head)) return more.join(" ");
  const all = [head, ...more].filter(Boolean).join(" ");
  if (/^["']/.test(all)) return unquote(all);
  if (/^[[{&*!%@`]/.test(all) || more.some((l) => l.startsWith("- "))) return null;
  const plain = all.replace(/(^|\s)#.*$/, "").trim();
  return plain === "~" || plain === "null" ? "" : plain;
}

function list(first: string, rest: string[]): string[] | null {
  const head = first.trim();
  const more = rest.map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  let parts: string[];
  if (!head && more.length && more.every((l) => /^-(\s|$)/.test(l))) parts = more.map((l) => l.slice(1).trim());
  else {
    const all = [head, ...more].join(" ").trim();
    const flow = /^\[(.*)\]\s*(?:#.*)?$/.exec(all);
    if (!flow && /^[[{&*!|>]/.test(all)) return null;
    parts = (flow ? flow[1] : all).match(/\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^,]+)/g)?.map((p) => p.trim()).filter(Boolean) ?? [];
  }
  const out = parts.map((p) => (/^["']/.test(p) ? unquote(p) : p));
  return out.includes(null) ? null : (out as string[]);
}

export interface FrontMatter { name?: string; title?: string; description?: string; tags: string[]; collections: string[]; /** Every other line, exactly as written. */ extra: string; keys: string[] }

const KNOWN = ["name", "title", "description", "tags", "collections"];
/** The keys entryText writes itself. The others stay in `extra`, even when they are read as well. */
const WRITTEN: Record<OwnKind, string[]> = { skill: ["name", "description"], command: ["description"], prompt: KNOWN.slice(1), workflow: KNOWN.slice(1), eval: KNOWN.slice(1) };

/** Splits a file into its front matter and its text. Lines that aren't in `written` stay in `extra`, so nothing is lost. */
export function readFrontMatter(raw: string, written = KNOWN): { front: FrontMatter | null; body: string } {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const m = /^---[ \t]*\n(?:([\s\S]*?)\n)?---[ \t]*(?:\n|$)/.exec(text);
  const lines = m?.[1]?.split("\n") ?? [];
  const isKey = (l: string) => /^[A-Za-z_][\w.-]*:(\s|$)/.test(l);
  // A page that only starts with a line across it isn't front matter
  if (!m || (lines.some((l) => l.trim()) && !isKey(lines.find((l) => l.trim() && !l.startsWith("#")) ?? ""))) return { front: null, body: text.trim() };
  const front: FrontMatter = { tags: [], collections: [], extra: "", keys: [] };
  const extra: string[] = [];
  for (let i = 0; i < lines.length;) {
    let end = i + 1;
    if (!isKey(lines[i])) { extra.push(lines[i]); i = end; continue; }
    while (end < lines.length && !isKey(lines[end])) end++;
    const at = lines[i].indexOf(":");
    const key = lines[i].slice(0, at), first = lines[i].slice(at + 1), rest = lines.slice(i + 1, end);
    const again = front.keys.includes(key); // the first one counts
    front.keys.push(key);
    let used = false;
    if (again) { /* kept below */ } else if (key === "name" || key === "title" || key === "description") {
      const v = scalar(first, rest);
      if (v !== null) { front[key] = v; used = true; }
    } else if (key === "tags" || key === "collections") {
      const v = list(first, rest);
      if (v) { front[key] = v; used = true; }
    }
    if (!used || !written.includes(key)) extra.push(...lines.slice(i, end));
    else if (!/^\s*[|>]/.test(first)) extra.push(...rest.filter((l) => /^\s*#/.test(l)));
    i = end;
  }
  front.extra = extra.join("\n").trim();
  return { front, body: text.slice(m[0].length).trim() };
}

/* ── Files to entries ────────────────────────────────────────────────── */

/** An entry read from a file, before anything is saved. */
export interface Found {
  source: string;
  kind: OwnKind;
  title: string;
  description: string;
  body: string;
  tags: string[];
  collections: string[];
  extra: string;
  files: RawFile[];
  /** The file itself says the title, tags and collections, so it wins over vault.json. */
  complete?: boolean;
  id?: string;
  from?: string;
  created?: string;
}

const spaced = (s: string) => { const t = s.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim(); return t ? t[0].toUpperCase() + t.slice(1) : ""; };
const base = (path: string) => path.slice(path.lastIndexOf("/") + 1);
const dirOf = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);

function kindFrom(path: string, front: FrontMatter | null): OwnKind {
  if (/(^|\/)skill\.md$/i.test(path)) return "skill";
  for (const part of path.toLowerCase().split("/").slice(0, -1).reverse()) {
    const kind = OWN_KINDS.find((k) => DIRS[k] === part);
    if (kind && kind !== "skill") return kind;
  }
  if (front?.name && front.description) return "skill";
  return front?.keys.some((k) => k === "argument-hint" || k === "allowed-tools") ? "command" : "prompt";
}

export function readEntry(path: string, text: string): Found {
  const kind = kindFrom(path, readFrontMatter(text).front);
  const { front, body } = readFrontMatter(text, WRITTEN[kind]);
  const file = /(^|\/)skill\.md$/i.test(path) ? base(dirOf(path).slice(0, -1)) : base(path);
  const heading = /^#\s+(.+)$/m.exec(body)?.[1]?.trim();
  const firstLine = body.split("\n", 1)[0].replace(/^#+\s*/, "").trim();
  const title = front?.title || spaced(front?.name ?? "") || spaced(file) || heading || (firstLine.length > 60 ? `${firstLine.slice(0, 57).trimEnd()}…` : firstLine) || "Untitled";
  return { source: path, kind, title, description: (front?.description ?? "").replace(/\s+/g, " ").trim(), body, tags: front?.tags ?? [], collections: front?.collections ?? [], extra: front?.extra ?? "", files: [], ...(front?.title && kind !== "skill" && kind !== "command" ? { complete: true } : {}) };
}

export interface MetaEntry { id: string; kind: OwnKind; title: string; tags: string[]; collections: string[]; created: string; from?: string }
export interface Meta { app: "promptuary-ai-vault"; version: 1; entries: Record<string, MetaEntry>; favourites: string[] }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Null when it isn't ours or can't be read. */
export function readMeta(text: string): Meta | null {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return null; }
  if (!isObj(raw) || raw.app !== "promptuary-ai-vault" || !isObj(raw.entries)) return null;
  const entries: Record<string, MetaEntry> = Object.create(null);
  for (const [path, e] of Object.entries(raw.entries)) {
    if (!isObj(e) || typeof e.id !== "string" || typeof e.title !== "string" || !OWN_KINDS.includes(e.kind as OwnKind)) continue;
    entries[path] = { id: e.id, kind: e.kind as OwnKind, title: e.title, tags: strings(e.tags), collections: strings(e.collections), created: typeof e.created === "string" ? e.created : "", ...(typeof e.from === "string" ? { from: e.from } : {}) };
  }
  return { app: "promptuary-ai-vault", version: 1, entries, favourites: strings(raw.favourites) };
}

export function withMeta(found: Found, meta: MetaEntry | undefined): Found {
  if (!meta) return found;
  const known = { ...found, id: meta.id, kind: meta.kind, created: meta.created, from: meta.from };
  return found.complete ? known : { ...known, title: meta.title || found.title, tags: meta.tags, collections: meta.collections };
}

const decode = (bytes: Uint8Array): string | null => { try { const t = new TextDecoder("utf-8", { fatal: true }).decode(bytes); return t.includes("\0") ? null : t; } catch { return null; } };
export const textOf = decode;
const JUNK = /(^|\/)(__MACOSX|\.git|node_modules|\.DS_Store|Thumbs\.db)(\/|$)/;
const TEXT = /\.(md|markdown|mdx|txt)$/i;

/** Finds the entries in a pile of files. `left` names the files that belong to none of them. */
export function findEntries(all: RawFile[]): { found: Found[]; left: string[] } {
  const files = all.map((f) => ({ ...f, path: f.path.replace(/\\/g, "/").replace(/^(\.?\/)+/, "") })).filter((f) => f.path && !JUNK.test(f.path));
  const metaFile = files.filter((f) => base(f.path) === META_FILE).sort((a, b) => a.path.length - b.path.length).find((f) => readMeta(decode(f.bytes) ?? ""));
  const meta = metaFile ? readMeta(decode(metaFile.bytes)!) : null;
  const root = metaFile ? dirOf(metaFile.path) : "";
  const metaFor = (path: string) => (path.startsWith(root) ? meta?.entries[path.slice(root.length)] : undefined);

  // The deepest folder first, so a skill inside another keeps its own files
  const skills = files.filter((f) => /(^|\/)skill\.md$/i.test(f.path) && decode(f.bytes) !== null).sort((a, b) => dirOf(b.path).length - dirOf(a.path).length);
  const taken = new Set<string>(skills.map((s) => s.path));
  if (metaFile) taken.add(metaFile.path);
  const found: Found[] = skills.map((s) => {
    const dir = dirOf(s.path);
    const beside = files.filter((f) => !taken.has(f.path) && f.path.startsWith(dir) && cleanPath(f.path.slice(dir.length)));
    // A SKILL.md beside other folders' files at the very top would claim everything: only when it is the one skill
    const own = dir || skills.length === 1 ? beside : [];
    own.forEach((f) => taken.add(f.path));
    return withMeta({ ...readEntry(s.path, decode(s.bytes)!), files: own.map((f) => ({ path: f.path.slice(dir.length), bytes: f.bytes })) }, metaFor(s.path));
  });
  const left: string[] = [];
  for (const f of files) {
    if (taken.has(f.path)) continue;
    const text = TEXT.test(f.path) ? decode(f.bytes) : null;
    if (text?.trim()) found.push(withMeta(readEntry(f.path, text), metaFor(f.path)));
    else left.push(f.path);
  }
  return { found: found.sort((a, b) => a.source.localeCompare(b.source)), left };
}

/** Files that explain a project, rather than being something to use. */
export const isReadme = (path: string) => /^(readme|licen[cs]e|changelog|contributing|code_of_conduct)(\.[a-z-]+)*$/i.test(base(path));
/** Files that could be run. AI Vault never does. */
export const isScript = (path: string) => /\.(sh|bash|zsh|fish|ps1|bat|cmd|py|js|mjs|cjs|ts|rb|pl|php|lua|swift|applescript|scpt|exe|app|jar|command)$/i.test(path);

/* ── Entries to files ────────────────────────────────────────────────── */

export interface Placed { id: string; /** The entry's own file. */ path: string; text: string; /** With their full paths. */ files: RawFile[]; meta: MetaEntry }

const yaml = (s: string) => JSON.stringify(s.replace(/\s+/g, " ").trim());
const yamlList = (key: string, v: string[]) => (v.length ? `${key}: [${v.map(yaml).join(", ")}]\n` : "");

/** The text of an entry's file. `name` is the file's or the skill folder's name. */
export function entryText(e: OwnEntry, name: string): string {
  if (e.kind === "skill") return toSkillMd({ id: name, description: e.description }, e.body, e.extra);
  if (e.kind === "command") return toSlashCommand(e, e.body, e.extra);
  return `---\ntitle: ${yaml(e.title)}\n${e.description.trim() ? `description: ${yaml(e.description)}\n` : ""}${yamlList("tags", e.tags)}${yamlList("collections", e.collections)}${e.extra.trim() ? `${e.extra.trim()}\n` : ""}---\n\n${e.body.trim()}\n`;
}

const mainPath = (kind: OwnKind, name: string) => (kind === "skill" ? `skills/${name}/SKILL.md` : `${DIRS[kind]}/${name}.md`);
export const nameIn = (path: string) => (/\/skill\.md$/i.test(path) ? base(path.slice(0, -9)) : base(path).replace(TEXT, ""));

/**
 * Where every entry goes. `keep` holds the paths used last time: an entry stays there, so a new title
 * doesn't move a file someone else points at. `busy` are paths that something else already uses.
 */
export function placeEntries(own: Pick<OwnData, "entries" | "files">, keep = new Map<string, string>(), busy: Iterable<string> = []): Placed[] {
  const used = new Set([...busy].map((p) => p.toLowerCase()));
  // A folder inside prompts/ or another ending is fine too: someone put it there
  const fits = (e: OwnEntry, path: string) => path.startsWith(`${DIRS[e.kind]}/`) && (e.kind === "skill" ? /\/skill\.md$/i : TEXT).test(path);
  for (const e of own.entries) { const p = keep.get(e.id); if (p && fits(e, p)) used.add(p.toLowerCase()); }
  const files = new Map<string, OwnFile[]>();
  for (const f of own.files) files.set(f.entryId, [...(files.get(f.entryId) ?? []), f]);
  return [...own.entries].sort((a, b) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)).map((e) => {
    let path = keep.get(e.id);
    if (!path || !fits(e, path)) {
      const name = slug(e.title);
      path = mainPath(e.kind, name);
      for (let n = 2; used.has(path.toLowerCase()); n++) path = mainPath(e.kind, `${name}-${n}`);
      used.add(path.toLowerCase());
    }
    const dir = e.kind === "skill" ? dirOf(path) : "";
    return {
      id: e.id, path, text: entryText(e, nameIn(path)),
      files: dir ? (files.get(e.id) ?? []).filter((f) => f.path.toLowerCase() !== "skill.md").map((f) => ({ path: dir + f.path, bytes: f.bytes })) : [],
      meta: { id: e.id, kind: e.kind, title: e.title, tags: e.tags, collections: e.collections, created: e.created, ...(e.from ? { from: e.from } : {}) },
    };
  });
}

export function metaText(placed: Placed[], favourites: string[]): string {
  const meta: Meta = { app: "promptuary-ai-vault", version: 1, entries: Object.fromEntries([...placed].sort((a, b) => a.path.localeCompare(b.path)).map((p) => [p.path, p.meta])), favourites };
  return `${JSON.stringify(meta, null, 2)}\n`;
}

/** Everything to put in a ZIP. */
export function toFiles(own: Pick<OwnData, "entries" | "files">, favourites: string[]): RawFile[] {
  const enc = new TextEncoder();
  const placed = placeEntries(own);
  return [{ path: META_FILE, bytes: enc.encode(metaText(placed, favourites)) }, ...placed.flatMap((p) => [{ path: p.path, bytes: enc.encode(p.text) }, ...p.files])];
}

/* ── Is it already here? ─────────────────────────────────────────────── */

const flat = (s: string) => s.replace(/\s+/g, " ").trim();
export const sameBytes = (a: Uint8Array, b: Uint8Array) => a.length === b.length && a.every((x, i) => x === b[i]);

export function sameFiles(a: RawFile[], b: RawFile[]): boolean {
  if (a.length !== b.length) return false;
  const other = new Map(b.map((f) => [f.path, f.bytes]));
  return a.every((f) => { const g = other.get(f.path); return g !== undefined && sameBytes(f.bytes, g); });
}

/** The same thing to someone using it: tags and collections may differ. */
export const sameAs = (f: Found, e: OwnEntry, files: OwnFile[]) =>
  f.kind === e.kind && slug(f.title) === slug(e.title) && flat(f.description) === flat(e.description) && f.body.trim() === e.body.replace(/\r\n?/g, "\n").trim() && f.extra.trim() === e.extra.trim()
  && sameFiles(f.files, e.kind === "skill" ? files.filter((x) => x.entryId === e.id) : []);

export type Match = { state: "new" } | { state: "same" | "different"; entry: OwnEntry };

export function matchOf(f: Found, own: Pick<OwnData, "entries" | "files">): Match {
  const same = own.entries.find((e) => sameAs(f, e, own.files));
  if (same) return { state: "same", entry: same };
  const like = own.entries.find((e) => e.id === f.id) ?? own.entries.find((e) => e.kind === f.kind && slug(e.title) === slug(f.title));
  return like ? { state: "different", entry: like } : { state: "new" };
}

/* ── Adding ──────────────────────────────────────────────────────────── */

export interface Choice { found: Found; /** The entry it takes the place of. */ replaces?: string }

/** Adds what was chosen. The text of a replaced entry goes into its version history. */
export function addFound(now: OwnData, picks: Choice[], at = new Date().toISOString()): { own: OwnData; ids: string[] } {
  const entries = new Map(now.entries.map((e) => [e.id, e]));
  let files = now.files;
  const versions = [...now.versions];
  const ids = picks.map(({ found: f, replaces }) => {
    const old = replaces ? entries.get(replaces) : undefined;
    const id = old?.id ?? (f.id && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(f.id) && !entries.has(f.id) ? f.id : crypto.randomUUID());
    if (old) versions.push(versionOf(old, "Before an import replaced it", at));
    const created = old?.created ?? (f.created && !Number.isNaN(Date.parse(f.created)) ? new Date(f.created).toISOString() : at);
    const from = f.from ?? old?.from;
    entries.set(id, {
      id, kind: f.kind, title: f.title, description: f.description, body: f.body, tags: f.tags.length || !old ? f.tags : old.tags, collections: f.collections.length || !old ? f.collections : old.collections,
      extra: f.extra, ...(from ? { from } : {}), created, updated: old && old.updated >= at ? new Date(Date.parse(old.updated) + 1).toISOString() : at,
    });
    files = [...files.filter((x) => x.entryId !== id), ...f.files.map((x) => ({ entryId: id, path: x.path, bytes: Uint8Array.from(x.bytes) }))];
    return id;
  });
  return { own: { entries: [...entries.values()], files, versions }, ids };
}
