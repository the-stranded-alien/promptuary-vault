"use client";

import { Download, Folder, Upload, Warning, Write, NamedIcon } from "@/icons";
import { exportMany } from "@/lib/exportOwn";
import { Browser, ItemList } from "./Browser";
import { NewButton } from "./NewButton";
import { EmptyState, Menu } from "./ui";
import { useVault } from "./VaultProvider";

export function MineView() {
  const { mine, own, ui, data, toast } = useVault();
  const collections = [...new Set(own.entries.flatMap((e) => e.collections))].sort((a, b) => a.localeCompare(b));
  const save = (collection?: string) => void exportMany(data.favourites, collection).then(
    (n) => toast({ message: `Exported ${n === 1 ? "1 entry" : `${n} entries`} to a ZIP file.` }),
    () => toast({ tone: "error", message: "The export couldn’t be made. Try again." }));
  return (
    <div className="v-page">
      <div className="v-page-head">
        <span className="v-tile-icon"><Write size={20} /></span>
        <div>
          <h1 className="v-page-title">{mine.name}</h1>
          <p className="v-page-lede">{mine.description}</p>
        </div>
        <span className="end">
          {own.entries.length > 0 && (
            <Menu label="Export" showTooltip={false} buttonClassName="v-btn v-btn-secondary" items={[
              { label: `Everything (${own.entries.length})`, icon: Download, hint: ".zip", onSelect: () => save() },
              ...(collections.length ? [{ divider: true } as const, { heading: "One collection" } as const, ...collections.map((c) => ({ label: c, icon: Folder, hint: ".zip", onSelect: () => save(c) }))] : []),
            ]}><Download size={16} /> Export</Menu>
          )}
          <span className="v-narrow"><NewButton /></span>
        </span>
      </div>
      {own.status === "failed" && !own.entries.length ? (
        <EmptyState icon={Warning} title="Your entries can’t be opened right now">{own.error} Nothing was deleted.</EmptyState>
      ) : own.status === "loading" ? <p className="v-muted" role="status">Opening your entries…</p>
      : !own.entries.length ? (
        <EmptyState icon={Write} title="Nothing of yours yet"
          action={<div className="v-import-pick"><button type="button" className="v-btn v-btn-secondary" onClick={() => ui.setImporting(true)}><Upload size={16} /> Import</button><button type="button" className="v-btn v-btn-secondary" onClick={() => ui.setPalette(true)}>Find something to copy</button></div>}>
          Choose New to write your own, or import files you have. Or open any entry in the library and choose Make it mine to change a copy.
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
