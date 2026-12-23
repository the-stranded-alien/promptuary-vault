"use client";

import { Notes, Search, Star } from "@/icons";
import { ItemList, LayoutSwitch } from "./Browser";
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
        <span className="v-tile-icon"><Star size={20} /></span>
        <div>
          <h1 className="v-page-title">Favourites</h1>
          <p className="v-page-lede">The entries you starred, and the ones you wrote notes on. Saved on this device.</p>
        </div>
        {favourites.length + noted.length > 0 && <LayoutSwitch />}
      </div>

      {favourites.length ? (
        <>
        <h2 className="sr-only">Starred entries</h2>
        <ItemList items={favourites.map((l) => l.item)} showSection stagger />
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
          <ItemList items={noted.map((l) => l.item)} showSection match={(i) => {
            const { text } = data.notes[i.key];
            return `Note: ${text.slice(0, 80)}${text.length > 80 ? "…" : ""}`;
          }} />
        </>
      )}
    </div>
  );
}
