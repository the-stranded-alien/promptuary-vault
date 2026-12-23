"use client";

import { Warning, Write, NamedIcon } from "@/icons";
import { Browser, ItemList } from "./Browser";
import { NewButton } from "./NewButton";
import { EmptyState } from "./ui";
import { useVault } from "./VaultProvider";

export function MineView() {
  const { mine, own, ui } = useVault();
  return (
    <div className="v-page">
      <div className="v-page-head">
        <span className="v-tile-icon"><Write size={20} /></span>
        <div>
          <h1 className="v-page-title">{mine.name}</h1>
          <p className="v-page-lede">{mine.description}</p>
        </div>
        <span className="end v-narrow"><NewButton /></span>
      </div>
      {own.status === "failed" && !own.entries.length ? (
        <EmptyState icon={Warning} title="Your entries can’t be opened right now">{own.error} Nothing was deleted.</EmptyState>
      ) : own.status === "loading" ? <p className="v-muted" role="status">Opening your entries…</p>
      : !own.entries.length ? (
        <EmptyState icon={Write} title="Nothing of yours yet"
          action={<button type="button" className="v-btn v-btn-secondary" onClick={() => ui.setPalette(true)}>Find something to copy</button>}>
          Choose New to write your own. Or open any entry in the library and choose Make it mine to change a copy.
        </EmptyState>
      ) : (
        <Browser sectionId={mine.id} label="Search your entries">
          {mine.categories.map((c) => (
            <section key={c.id} aria-labelledby={`cat-${c.id}`}>
              <div className="v-group-title"><NamedIcon name={c.icon} size={16} /><h2 id={`cat-${c.id}`}>{c.name}</h2><span className="n">{c.items.length}</span></div>
              <ItemList items={c.items} />
            </section>
          ))}
        </Browser>
      )}
    </div>
  );
}
