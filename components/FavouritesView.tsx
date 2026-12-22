"use client";

import { Notes, Search, Star } from "@/icons";
import { ItemCard } from "./ItemCard";
import { EmptyState } from "./ui";
import { useVault } from "./VaultProvider";

export function FavouritesView() {
  const { data, byKey, ui } = useVault();
  const favourites = data.favourites.map((k) => byKey.get(k)).filter((l) => l !== undefined);
  const noted = Object.entries(data.notes)
    .sort((a, b) => b[1].updated - a[1].updated)
    .map(([k]) => byKey.get(k))
    .filter((l) => l !== undefined);

  return (
    <div className="v-page">
      <div className="v-page-head">
        <span className="v-tile-icon"><Star size={22} /></span>
        <div>
          <h1 className="v-page-title">Favourites</h1>
          <p className="v-page-lede">The entries you starred, and the ones you wrote notes on. Saved on this device.</p>
        </div>
      </div>

      {favourites.length ? (
        <>
        <h2 className="sr-only">Starred entries</h2>
        <div className="v-grid v-stagger">
          {favourites.map((l) => <ItemCard key={l.item.key} item={l.item} showSection />)}
        </div>
        </>
      ) : (
        <EmptyState icon={Star} title="No favourites yet"
          action={<button type="button" className="v-btn v-btn-primary" onClick={() => ui.setPalette(true)}><Search size={16} /> Find something to star</button>}>
          Star any entry with the favourite button, or press F while reading it. It will wait for you here.
        </EmptyState>
      )}

      {noted.length > 0 && (
        <>
          <div className="v-h2-row">
            <h2 className="v-h2"><Notes size={18} /> With your notes</h2>
          </div>
          <div className="v-grid">
            {noted.map((l) => <ItemCard key={l.item.key} item={l.item} showSection match={`Note: ${data.notes[l.item.key].text.slice(0, 80)}${data.notes[l.item.key].text.length > 80 ? "…" : ""}`} />)}
          </div>
        </>
      )}
    </div>
  );
}
