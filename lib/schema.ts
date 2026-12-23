/**
 * Validation for config/resources.json and the reference JSON files.
 * Pure functions (no fs), so the build, the tests and CI share them.
 * A bad entry fails the build with a message that names the entry.
 */
import type { ReferenceData } from "./types";

export const ICON_NAMES = [
  "message", "toolkit", "terminal", "branch", "experiment", "code", "network", "robot", "plan",
  "write", "data", "settings", "search", "command", "brain", "lightning", "checklist", "shield",
] as const;

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

type Json = unknown;
const isObj = (v: Json): v is Record<string, Json> => typeof v === "object" && v !== null && !Array.isArray(v);
const isStr = (v: Json): v is string => typeof v === "string" && v.trim().length > 0;

export interface RawItem { id: string; title: string; description: string; file: string; tags: string[]; added?: string }
export interface RawCategory { id: string; name: string; icon: string; items: RawItem[] }
export interface RawSection { id: string; name: string; icon: string; description: string; primary?: boolean; categories: RawCategory[] }
export interface RawConfig { sections: RawSection[] }

/** Returns a list of problems; an empty list means the config is valid. */
export function validateConfig(config: Json): string[] {
  const errors: string[] = [];
  if (!isObj(config) || !Array.isArray(config.sections)) return ["config: expected { \"sections\": [...] }"];
  const sectionIds = new Set<string>();

  config.sections.forEach((s, si) => {
    const at = `sections[${si}]${isObj(s) && isStr(s.id) ? ` (${s.id})` : ""}`;
    if (!isObj(s)) { errors.push(`${at}: expected an object`); return; }
    if (!isStr(s.id) || !SLUG.test(s.id)) errors.push(`${at}: "id" must be a lowercase slug`);
    else if (["bundles", "favourites", "mine"].includes(s.id)) errors.push(`${at}: this id is the address of another page`);
    else if (sectionIds.has(s.id)) errors.push(`${at}: duplicate section id`);
    else sectionIds.add(s.id);
    if (!isStr(s.name)) errors.push(`${at}: "name" is required`);
    if (!isStr(s.description)) errors.push(`${at}: "description" is required`);
    if (!ICON_NAMES.includes(s.icon as never)) errors.push(`${at}: unknown icon "${String(s.icon)}" (use one of ${ICON_NAMES.join(", ")})`);
    if (s.primary !== undefined && typeof s.primary !== "boolean") errors.push(`${at}: "primary" must be true or false`);
    if (!Array.isArray(s.categories) || s.categories.length === 0) { errors.push(`${at}: needs at least one category`); return; }

    const catIds = new Set<string>();
    s.categories.forEach((c, ci) => {
      const cat = `${at}.categories[${ci}]${isObj(c) && isStr(c.id) ? ` (${c.id})` : ""}`;
      if (!isObj(c)) { errors.push(`${cat}: expected an object`); return; }
      if (!isStr(c.id) || !SLUG.test(c.id)) errors.push(`${cat}: "id" must be a lowercase slug`);
      else if (catIds.has(c.id)) errors.push(`${cat}: duplicate category id`);
      else catIds.add(c.id);
      if (!isStr(c.name)) errors.push(`${cat}: "name" is required`);
      if (!ICON_NAMES.includes(c.icon as never)) errors.push(`${cat}: unknown icon "${String(c.icon)}"`);
      if (!Array.isArray(c.items) || c.items.length === 0) { errors.push(`${cat}: needs at least one item`); return; }

      const itemIds = new Set<string>();
      c.items.forEach((it, ii) => {
        const item = `${cat}.items[${ii}]${isObj(it) && isStr(it.id) ? ` (${it.id})` : ""}`;
        if (!isObj(it)) { errors.push(`${item}: expected an object`); return; }
        if (!isStr(it.id) || !SLUG.test(it.id)) errors.push(`${item}: "id" must be a lowercase slug`);
        else if (itemIds.has(it.id)) errors.push(`${item}: duplicate item id in this category`);
        else itemIds.add(it.id);
        if (!isStr(it.title)) errors.push(`${item}: "title" is required`);
        if (!isStr(it.description)) errors.push(`${item}: "description" is required`);
        if (!isStr(it.file) || !/\.(md|json)$/.test(it.file) || it.file.includes("..")) errors.push(`${item}: "file" must be a .md or .json path inside resources/${String(s.id)}/`);
        if (!Array.isArray(it.tags) || !it.tags.every(isStr)) errors.push(`${item}: "tags" must be a list of words`);
        if (it.added !== undefined && (!isStr(it.added) || !DATE.test(it.added))) errors.push(`${item}: "added" must be a date like 2026-12-12`);
      });
    });
  });
  return errors;
}

const VARIANTS = ["commands", "shortcuts", "code", "table", "steps", "tips", "cards", "text"];

/** Checks a parsed reference file. Returns problems; empty means valid. */
export function validateReference(data: Json, where: string): string[] {
  const errors: string[] = [];
  if (!isObj(data) || data.type !== "reference") return [`${where}: expected "type": "reference"`];
  if (data.intro !== undefined && typeof data.intro !== "string") errors.push(`${where}: "intro" must be text`);
  if (data.checked !== undefined && (!isStr(data.checked) || !DATE.test(data.checked))) errors.push(`${where}: "checked" must be a date like 2026-12-23`);
  if (data.sources !== undefined && (!Array.isArray(data.sources) || !data.sources.every((s) => isObj(s) && isStr(s.title) && isStr(s.url) && s.url.startsWith("https://")))) errors.push(`${where}: "sources" must be a list of { title, url } with https links`);
  if (data.related !== undefined && (!Array.isArray(data.related) || !data.related.every(isStr))) errors.push(`${where}: "related" must be a list of entry keys`);
  if (!Array.isArray(data.sections)) return [...errors, `${where}: "sections" must be a list`];
  data.sections.forEach((sec, i) => {
    const at = `${where} sections[${i}]`;
    if (!isObj(sec) || !VARIANTS.includes(sec.variant as string)) { errors.push(`${at}: unknown variant "${isObj(sec) ? String(sec.variant) : "?"}"`); return; }
    if (sec.variant !== "text" && !isStr(sec.title)) errors.push(`${at}: "title" is required`);
    switch (sec.variant) {
      case "commands":
      case "shortcuts":
      case "steps":
      case "tips":
      case "cards":
        if (!Array.isArray(sec.items) || !sec.items.every(isObj)) errors.push(`${at}: "items" must be a list of objects`);
        break;
      case "code":
        if (typeof sec.code !== "string" || !isStr(sec.language)) errors.push(`${at}: "code" and "language" are required`);
        break;
      case "table":
        if (!Array.isArray(sec.columns) || !Array.isArray(sec.rows)) errors.push(`${at}: "columns" and "rows" are required`);
        break;
      case "text":
        if (typeof sec.content !== "string") errors.push(`${at}: "content" is required`);
        break;
    }
  });
  return errors;
}

export function isReference(data: Json): data is ReferenceData {
  return isObj(data) && data.type === "reference";
}
