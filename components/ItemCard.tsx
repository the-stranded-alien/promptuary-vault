"use client";

import Link from "next/link";
import { Notes, Sliders, Star, NamedIcon } from "@/icons";
import { hrefOf } from "@/lib/mine";
import type { ItemMeta } from "@/lib/types";
import { useVault } from "./VaultProvider";

export function FavouriteButton({ itemKey, title, className = "pr-icon-btn v-star", size = 16 }: { itemKey: string; title: string; className?: string; size?: number }) {
  const { isFavourite, toggleFavourite } = useVault();
  const on = isFavourite(itemKey);
  const label = on ? `Remove “${title}” from favourites` : `Add “${title}” to favourites`;
  const short = on ? "Remove from favourites" : "Add to favourites";
  return (
    <button type="button" className={className} aria-pressed={on} aria-label={label} data-tooltip={short} data-tooltip-align="end"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFavourite(itemKey); }}>
      <Star size={size} variant={on ? "filled" : "outline"} />
    </button>
  );
}

export function ItemCard({ item, showSection = false, match }: { item: ItemMeta; showSection?: boolean; match?: string }) {
  const { byKey, data } = useVault();
  const loc = byKey.get(item.key);
  const hasNote = Boolean(data.notes[item.key]);
  return (
    <article className="v-card">
      <div className="v-card-top">
        <NamedIcon name={loc?.category.icon ?? ""} size={14} />
        <span>{showSection && loc ? `${loc.section.name} · ` : ""}{loc?.category.name}</span>
      </div>
      <FavouriteButton itemKey={item.key} title={item.title} className="pr-icon-btn v-star v-card-star" />
      <h3 className="v-card-title"><Link href={hrefOf(item.key)}>{item.title}</Link></h3>
      <p className="v-card-desc">{item.description}</p>
      {match && <p className="match" style={{ margin: 0 }}>{match}</p>}
      <div className="v-card-foot">
        {item.tags.slice(0, 3).map((t) => <span key={t} className="v-tag">{t}</span>)}
        <span className="meta">
          {hasNote && <><Notes size={12} /><span className="sr-only">Has your notes</span></>}
          {item.vars.length > 0 && <><Sliders size={12} /> {item.vars.length} {item.vars.length === 1 ? "blank" : "blanks"}</>}
          {item.kind === "reference" && (item.id === "guide" ? "Guide" : "Reference")}
        </span>
      </div>
    </article>
  );
}
