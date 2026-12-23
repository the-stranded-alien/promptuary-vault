"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronDown, Folder, LayoutGrid, List, Notes, Search, Sliders, Star, Tag, X, type Icon } from "@/icons";
import { searchBundles } from "@/lib/bundles";
import { search, tagCounts } from "@/lib/search";
import type { ItemMeta } from "@/lib/types";
import { BundleList } from "./BundleList";
import { ItemCard } from "./ItemCard";
import { EmptyState } from "./ui";
import { useFullText } from "./useFullText";
import { useVault } from "./VaultProvider";

const TAG_LIMIT = 24;

type Only = "favourites" | "notes" | "blanks";
const ONLY: { id: Only; label: string; icon: Icon }[] = [
  { id: "favourites", label: "Favourites", icon: Star },
  { id: "notes", label: "With notes", icon: Notes },
  { id: "blanks", label: "With blanks", icon: Sliders },
];

/** Entries as cards or as rows, whichever the reader chose. */
export function ItemList({ items, showSection, match, stagger }: { items: ItemMeta[]; showSection?: boolean; match?: (i: ItemMeta) => string | undefined; stagger?: boolean }) {
  const { prefs } = useVault();
  return (
    <div className={`${prefs.layout === "list" ? "v-list" : "v-grid"}${stagger ? " v-stagger" : ""}`} data-sections={showSection || undefined}>
      {items.map((i) => <ItemCard key={i.key} item={i} showSection={showSection} match={match?.(i)} />)}
    </div>
  );
}

export function LayoutSwitch() {
  const { prefs, setPrefs } = useVault();
  return (
    <div className="v-tabs v-layout-switch" role="group" aria-label="Show entries as">
      {([["grid", "Cards", LayoutGrid], ["list", "List", List]] as const).map(([id, label, IconC]) => (
        <button key={id} type="button" className="v-tab" aria-pressed={prefs.layout === id} aria-label={label} data-tooltip={label} data-tooltip-align="end" onClick={() => setPrefs({ layout: id })}>
          <IconC size={16} />
        </button>
      ))}
    </div>
  );
}

/**
 * Search, filters and results. `children` is what the page shows before anyone filters.
 * What's chosen is kept in the address, so Back and a copied link return to it.
 */
export function Browser({ sectionId, categoryId, label, above, children }: { sectionId?: string; categoryId?: string; label: string; above?: ReactNode; children: ReactNode }) {
  const { index, mine, entries, data } = useVault();
  const [query, setQuery] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [only, setOnly] = useState<Only[]>([]);
  const [collection, setCollection] = useState("");
  const [within, setWithin] = useState<string | null>(null);
  const [showTags, setShowTags] = useState(false);
  const ready = useRef(false);
  const fullText = useFullText(query.trim().length > 0);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    /* eslint-disable react-hooks/set-state-in-effect -- the address is only readable in the browser */
    setQuery(p.get("q") ?? "");
    setTags(p.getAll("tag"));
    setCollection(p.get("in") ?? "");
    setOnly(p.getAll("only").filter((o): o is Only => ONLY.some((x) => x.id === o)));
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (!ready.current) { ready.current = true; return; } // the first run is before the address was read
    const p = new URLSearchParams();
    if (query.trim()) p.set("q", query.trim());
    tags.forEach((t) => p.append("tag", t));
    only.forEach((o) => p.append("only", o));
    if (collection) p.set("in", collection);
    const next = p.size ? `?${p}` : "";
    if (next !== window.location.search) window.history.replaceState(window.history.state, "", window.location.pathname + next);
  }, [query, tags, only, collection]);

  const scope = useMemo(
    () => entries.map((e) => e.item).filter((i) => (!sectionId || i.sectionId === sectionId) && (!categoryId || i.categoryId === categoryId)),
    [entries, sectionId, categoryId],
  );
  const allTags = useMemo(() => tagCounts(scope).filter((t) => t.count > 1 || tags.includes(t.tag)), [scope, tags]);
  const shownTags = showTags ? allTags.slice(0, TAG_LIMIT) : [];
  for (const t of tags) if (!shownTags.some((s) => s.tag === t)) shownTags.push({ tag: t, count: 0 });

  const filtering = query.trim() !== "" || tags.length > 0 || only.length > 0 || collection !== "";
  const collections = [...new Set(scope.flatMap((i) => i.collections ?? []))].sort((a, b) => a.localeCompare(b));
  const hits = useMemo(() => {
    if (!filtering) return [];
    const favourites = new Set(data.favourites);
    return search(entries, query, { sectionId, categoryId, tags, fullText }).filter(({ item }) =>
      (!collection || item.collections?.includes(collection)) && only.every((o) => (o === "favourites" ? favourites.has(item.key) : o === "notes" ? Boolean(data.notes[item.key]) : item.vars.length > 0)));
  }, [filtering, entries, query, sectionId, categoryId, tags, fullText, only, collection, data.favourites, data.notes]);
  const bySection = sectionId ? [] : [mine, ...index.sections].map((s) => ({ id: s.id, name: s.name, n: hits.filter((h) => h.item.sectionId === s.id).length })).filter((s) => s.n);
  const inside = bySection.some((s) => s.id === within) ? within : null;
  const results = inside ? hits.filter((h) => h.item.sectionId === inside) : hits;
  const mentions = new Set(hits.filter((h) => h.inContent).map((h) => h.item.key));

  const packs = !sectionId && !inside && !tags.length && !only.length && !collection ? searchBundles(index.bundles, query) : [];

  const flip = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const clear = () => { setQuery(""); setTags([]); setOnly([]); setCollection(""); setWithin(null); };

  return (
    <>
      <div className="v-toolbar">
        <div className="v-input-wrap">
          <Search size={16} />
          <input className="v-input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={label} aria-label={label}
            onKeyDown={(e) => { if (e.key === "Escape" && query) { e.preventDefault(); setQuery(""); } }} />
        </div>
        <div className="v-toolbar-filters" role="group" aria-label="Filters">
          {ONLY.map((o) => (
            <button key={o.id} type="button" className="v-chip" aria-pressed={only.includes(o.id)} onClick={() => setOnly((cur) => flip(cur, o.id))}>
              <o.icon size={14} /> {o.label}
            </button>
          ))}
          {allTags.length > 0 && (
            <button type="button" className="v-chip" aria-expanded={showTags} aria-controls="tag-list" onClick={() => setShowTags((v) => !v)}>
              <Tag size={14} /> Tags {tags.length > 0 && <span className="n">{tags.length}</span>} <ChevronDown size={12} />
            </button>
          )}
        </div>
        <LayoutSwitch />
      </div>
      <div id="tag-list" className="v-tag-row" role="group" aria-label="Filter by tag" hidden={!shownTags.length}>
        {shownTags.map(({ tag }) => (
          <button key={tag} type="button" className="v-chip v-chip-sm" aria-pressed={tags.includes(tag)} onClick={() => setTags((cur) => flip(cur, tag))}>#{tag}</button>
        ))}
      </div>
      {sectionId && collections.length > 0 && (
        <div className="v-tag-row" role="group" aria-label="Collections">
          {collections.map((c) => <button key={c} type="button" className="v-chip" aria-pressed={collection === c} onClick={() => setCollection(collection === c ? "" : c)}><Folder size={14} /> {c}</button>)}
        </div>
      )}
      {above}

      <div className="v-results-note">
        <span role="status">{filtering && `${results.length === 1 ? "1 entry" : `${results.length} entries`}`}</span>
        {filtering && bySection.length > 1 && bySection.map((s) => (
          <button key={s.id} type="button" className="v-chip v-chip-sm" aria-pressed={inside === s.id} onClick={() => setWithin(inside === s.id ? null : s.id)}>
            {s.name} <span className="n">{s.n}</span>
          </button>
        ))}
        {filtering && <button type="button" className="v-link v-link-btn" onClick={clear}><X size={12} /> Clear</button>}
      </div>

      {!filtering ? children : results.length || packs.length ? (
        <>
          <h2 className="sr-only">Results</h2>
          {packs.length > 0 && <BundleList bundles={packs} />}
          <ItemList items={results.map((h) => h.item)} showSection={!sectionId} match={(i) => (mentions.has(i.key) ? `Mentions “${query.trim()}” in the text` : undefined)} />
        </>
      ) : (
        <EmptyState icon={Search} title="Nothing matches" action={<button type="button" className="v-btn v-btn-secondary" onClick={clear}>Clear filters</button>}>
          Try fewer words or another filter.
        </EmptyState>
      )}
    </>
  );
}
