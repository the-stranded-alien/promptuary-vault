/** The user's own entries, in the shape the rest of the app shows. */
import { ownKey, type OwnEntry, type OwnKind } from "./own";
import type { ItemMeta, SectionMeta } from "./types";
import { extractVars } from "./vars";

export const MINE = "mine";
export const KINDS: { id: OwnKind; name: string; plural: string; icon: string; section: string }[] = [
  { id: "prompt", name: "Prompt", plural: "Prompts", icon: "message", section: "prompts" },
  { id: "skill", name: "Skill", plural: "Skills", icon: "toolkit", section: "skills" },
  { id: "command", name: "Command", plural: "Commands", icon: "terminal", section: "commands" },
  { id: "workflow", name: "Workflow", plural: "Workflows", icon: "network", section: "workflows" },
  { id: "eval", name: "Eval", plural: "Evals", icon: "experiment", section: "evals" },
];
export const kindOf = (id: OwnKind) => KINDS.find((k) => k.id === id)!;
export const kindOfSection = (sectionId: string): OwnKind => KINDS.find((k) => k.section === sectionId)?.id ?? "prompt";

/** "PR review, v2" → "pr-review-v2": a name for files and for a skill. */
export function slug(title: string): string {
  return title.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "") || "untitled";
}

export function toItem(e: OwnEntry): ItemMeta {
  return {
    key: ownKey(e.id), id: slug(e.title), sectionId: MINE, categoryId: e.kind, title: e.title, description: e.description, tags: e.tags,
    collections: e.collections, file: e.kind === "skill" ? "SKILL.md" : `${slug(e.title)}.md`, kind: "markdown", vars: extractVars(e.body), words: e.body.split(/\s+/).filter(Boolean).length,
  };
}

/** A section like the built-in ones. Kinds with nothing in them are left out. */
export function mineSection(entries: OwnEntry[]): SectionMeta {
  return {
    id: MINE, name: "Yours", icon: "write", description: "What you wrote or copied. Saved on this device.", primary: false,
    categories: KINDS.map((k) => ({ id: k.id, name: k.plural, icon: k.icon, items: entries.filter((e) => e.kind === k.id).map(toItem) })).filter((c) => c.items.length),
  };
}

/** The page of an entry. Built-in ones have a page each; yours share one, because only this browser knows them. */
export function hrefOf(key: string): string {
  return key.startsWith("mine/entry/") ? `/mine/entry/?id=${key.slice(11)}` : `/${key}/`;
}
export const editHref = (id: string) => `/mine/entry/?id=${id}&edit=1`;
export const newHref = (kind: OwnKind) => `/mine/entry/?id=${crypto.randomUUID()}&new=${kind}`;

export function blankEntry(id: string, kind: OwnKind): OwnEntry {
  const at = new Date().toISOString();
  return { id, kind, title: "", description: "", body: "", tags: [], collections: [], extra: "", created: at, updated: at };
}
