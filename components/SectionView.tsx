"use client";

import Link from "next/link";
import { NamedIcon } from "@/icons";
import { Browser, ItemList } from "./Browser";
import { useVault } from "./VaultProvider";

export function SectionView({ sectionId, categoryId }: { sectionId: string; categoryId?: string }) {
  const { index } = useVault();
  const section = index.sections.find((s) => s.id === sectionId)!;
  const category = categoryId ? section.categories.find((c) => c.id === categoryId) : undefined;
  const total = section.categories.reduce((n, c) => n + c.items.length, 0);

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
        <span className="v-tile-icon"><NamedIcon name={category?.icon ?? section.icon} size={20} /></span>
        <div>
          <h1 className="v-page-title">{category ? category.name : section.name}</h1>
          <p className="v-page-lede">{category ? section.id === "commands" ? `${category.items.length} ${category.items.length === 1 ? "page" : "pages"} on ${category.name}.` : `${category.items.length} ${section.name.toLowerCase()} in ${category.name}.` : section.description}</p>
        </div>
      </div>

      <Browser key={`${sectionId}/${categoryId ?? ""}`} sectionId={sectionId} categoryId={categoryId} label={`Search ${category ? category.name : section.name.toLowerCase()}`}
        above={
          <nav aria-label="Categories">
            <ul className="v-filter-row">
              <li><Link className="v-chip" href={`/${section.id}/`} aria-current={!category ? "page" : undefined}>All <span className="n">{total}</span></Link></li>
              {section.categories.map((c) => (
                <li key={c.id}>
                  <Link className="v-chip" href={`/${section.id}/${c.id}/`} aria-current={c.id === categoryId ? "page" : undefined}>{c.name} <span className="n">{c.items.length}</span></Link>
                </li>
              ))}
            </ul>
          </nav>
        }>
        {category ? (
          <>
            <h2 className="sr-only">Entries</h2>
            <ItemList items={category.items} stagger />
          </>
        ) : section.categories.map((c) => (
          <section key={c.id} aria-labelledby={`cat-${c.id}`}>
            <div className="v-group-title">
              <NamedIcon name={c.icon} size={16} />
              <h2 id={`cat-${c.id}`}><Link href={`/${section.id}/${c.id}/`}>{c.name}</Link></h2>
              <span className="n">{c.items.length}</span>
            </div>
            <ItemList items={c.items} />
          </section>
        ))}
      </Browser>
    </div>
  );
}
