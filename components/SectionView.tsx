"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Search, X, NamedIcon } from "@/icons";
import { search, tagCounts } from "@/lib/search";
import { ItemCard } from "./ItemCard";
import { EmptyState } from "./ui";
import { useFullText } from "./useFullText";
import { useVault } from "./VaultProvider";

const TAG_LIMIT = 14;

export function SectionView({ sectionId, categoryId }: { sectionId: string; categoryId?: string }) {
  const { index, entries } = useVault();
  const section = index.sections.find((s) => s.id === sectionId)!;
  const category = categoryId ? section.categories.find((c) => c.id === categoryId) : undefined;
  const [query, setQuery] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [showAllTags, setShowAllTags] = useState(false);
  const fullText = useFullText(query.trim().length > 0);

  // ?tag=… links (from an entry's tags) preselect a tag.
  useEffect(() => {
    const tag = new URLSearchParams(window.location.search).get("tag");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only readable in the browser
    if (tag) setTags([tag]);
  }, []);

  const scope = useMemo(() => (category ? category.items : section.categories.flatMap((c) => c.items)), [section, category]);
  const allTags = useMemo(() => tagCounts(scope).filter((t) => t.count > 1 || tags.includes(t.tag)), [scope, tags]);
  const visibleTags = showAllTags ? allTags : allTags.slice(0, TAG_LIMIT);
  for (const t of tags) if (!visibleTags.some((v) => v.tag === t)) visibleTags.push({ tag: t, count: 0 });

  const filtering = query.trim() !== "" || tags.length > 0;
  const hits = useMemo(
    () => search(entries, query, { sectionId, categoryId, tags, fullText }),
    [entries, query, sectionId, categoryId, tags, fullText],
  );

  const toggleTag = (t: string) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const clear = () => { setQuery(""); setTags([]); };

  return (
    <div className="v-page">
      {category && (
        <nav className="v-crumbs" aria-label="Breadcrumb">
          <Link href={`/${section.id}/`}>{section.name}</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{category.name}</span>
        </nav>
      )}
      <div className="v-page-head">
        <span className="v-tile-icon"><NamedIcon name={category?.icon ?? section.icon} size={22} /></span>
        <div>
          <h1 className="v-page-title">{category ? category.name : section.name}</h1>
          <p className="v-page-lede">
            {category ? `${category.items.length} ${section.name.toLowerCase()} in ${category.name}.` : section.description}
          </p>
        </div>
      </div>

      <div className="v-filterbar">
        <div className="v-input-wrap">
          <Search size={15} />
          <input
            className="v-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Filter ${category ? category.name : section.name.toLowerCase()}…`}
            aria-label={`Filter ${category ? category.name : section.name}`}
          />
        </div>
        <div className="v-filter-row" role="list" aria-label="Categories">
          <span role="listitem">
            <Link className="v-chip" href={`/${section.id}/`} aria-current={!category ? "page" : undefined}>
              All <span className="n">{section.categories.reduce((n, c) => n + c.items.length, 0)}</span>
            </Link>
          </span>
          {section.categories.map((c) => (
            <span role="listitem" key={c.id}>
              <Link className="v-chip" href={`/${section.id}/${c.id}/`} aria-current={c.id === categoryId ? "page" : undefined}>
                {c.name} <span className="n">{c.items.length}</span>
              </Link>
            </span>
          ))}
        </div>
        {allTags.length > 0 && (
          <div className="v-filter-row" role="group" aria-label="Filter by tag" style={{ flexWrap: "wrap", overflow: "visible" }}>
            {visibleTags.map(({ tag }) => (
              <button key={tag} type="button" className="v-chip v-chip-sm" aria-pressed={tags.includes(tag)} onClick={() => toggleTag(tag)}>
                #{tag}
              </button>
            ))}
            {allTags.length > TAG_LIMIT && (
              <button type="button" className="v-chip v-chip-sm" onClick={() => setShowAllTags((v) => !v)} aria-expanded={showAllTags}>
                {showAllTags ? "Fewer tags" : `${allTags.length - TAG_LIMIT} more tags`}
              </button>
            )}
          </div>
        )}
      </div>

      <p className="v-results-note" role="status" aria-live="polite">
        {filtering && (
          <>
            {hits.length === 1 ? "1 entry" : `${hits.length} entries`} {query.trim() && <>match “{query.trim()}”</>}
            {tags.length > 0 && <> tagged {tags.map((t) => `#${t}`).join(", ")}</>}.{" "}
            <button type="button" className="v-link" style={{ background: "none", border: 0, padding: 0 }} onClick={clear}>
              <X size={12} /> Clear filters
            </button>
          </>
        )}
      </p>

      {(filtering || category) && <h2 className="sr-only">Entries</h2>}
      {filtering ? (
        hits.length ? (
          <div className="v-grid">
            {hits.map((h) => (
              <ItemCard key={h.item.key} item={h.item} match={h.inContent ? `Mentions “${query.trim()}” in the text` : undefined} />
            ))}
          </div>
        ) : (
          <EmptyState icon={Search} title="Nothing matches"
            action={<button type="button" className="v-btn v-btn-secondary" onClick={clear}>Clear filters</button>}>
            Try fewer words or another tag. Search with ⌘K looks across every section.
          </EmptyState>
        )
      ) : category ? (
        <div className="v-grid v-stagger">
          {category.items.map((i) => <ItemCard key={i.key} item={i} />)}
        </div>
      ) : (
        section.categories.map((c) => {
          return (
            <section key={c.id} aria-labelledby={`cat-${c.id}`}>
              <div className="v-group-title">
                <NamedIcon name={c.icon} size={16} />
                <h2 id={`cat-${c.id}`}><Link href={`/${section.id}/${c.id}/`}>{c.name}</Link></h2>
                <span className="n">{c.items.length}</span>
              </div>
              <div className="v-grid">
                {c.items.map((i) => <ItemCard key={i.key} item={i} />)}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
