/**
 * Search across every section. Each word in the query must match somewhere
 * (title, tags, description, category, section or, once loaded, the full text).
 * Titles weigh most, full text least.
 */
import type { ItemMeta, VaultIndex } from "./types";

export interface SearchEntry {
  item: ItemMeta;
  sectionName: string;
  categoryName: string;
}

export interface SearchHit extends SearchEntry {
  score: number;
  /** True when the only match was inside the content. */
  inContent: boolean;
}

export interface SearchOptions {
  sectionId?: string;
  categoryId?: string;
  tags?: string[];
  /** Lower-cased full text per item key, from /search-index.json. */
  fullText?: Map<string, string>;
  limit?: number;
}

export function entriesOf(index: Pick<VaultIndex, "sections">): SearchEntry[] {
  return index.sections.flatMap((s) =>
    s.categories.flatMap((c) => c.items.map((item) => ({ item, sectionName: s.name, categoryName: c.name }))),
  );
}

export function normalise(text: string): string {
  return text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
}

export function terms(query: string): string[] {
  return normalise(query).split(/[\s,]+/).map((t) => t.trim()).filter(Boolean);
}

function scoreTerm(term: string, e: SearchEntry, full?: string): { score: number; content: boolean } {
  const title = normalise(e.item.title);
  let best = 0;
  if (title.startsWith(term)) best = 14;
  else if (title.split(/[\s\-/]+/).some((w) => w.startsWith(term))) best = 11;
  else if (title.includes(term)) best = 8;
  for (const tag of e.item.tags) {
    const t = normalise(tag);
    if (t === term) best = Math.max(best, 7);
    else if (t.includes(term)) best = Math.max(best, 5);
  }
  if (normalise(e.categoryName).includes(term) || normalise(e.sectionName).includes(term)) best = Math.max(best, 4);
  if (normalise(e.item.description).includes(term)) best = Math.max(best, 3);
  if (best > 0) return { score: best, content: false };
  if (full?.includes(term)) return { score: 1, content: true };
  return { score: 0, content: false };
}

export function search(entries: SearchEntry[], query: string, opts: SearchOptions = {}): SearchHit[] {
  const q = terms(query);
  const wanted = opts.tags?.map(normalise) ?? [];
  const hits: SearchHit[] = [];

  for (const e of entries) {
    if (opts.sectionId && e.item.sectionId !== opts.sectionId) continue;
    if (opts.categoryId && e.item.categoryId !== opts.categoryId) continue;
    if (wanted.length && !wanted.every((t) => e.item.tags.some((x) => normalise(x) === t))) continue;

    let score = 0;
    let onlyContent = q.length > 0;
    let ok = true;
    for (const term of q) {
      const r = scoreTerm(term, e, opts.fullText?.get(e.item.key));
      if (!r.score) { ok = false; break; }
      score += r.score;
      if (!r.content) onlyContent = false;
    }
    if (ok) hits.push({ ...e, score, inContent: onlyContent });
  }

  if (q.length) hits.sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title));
  return opts.limit ? hits.slice(0, opts.limit) : hits;
}

/** Tags in a set of items, most used first. */
export function tagCounts(items: ItemMeta[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const i of items) for (const t of i.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
